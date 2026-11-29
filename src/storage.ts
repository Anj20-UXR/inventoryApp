import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { migratePantry, validatePantry, type LegacyPantry, type PreviousPantry, type Pantry } from './domain'

export interface PhotoRecord { id: string; data: Blob }
interface ShelfDB extends DBSchema {
  pantry: { key: string; value: Pantry | PreviousPantry | LegacyPantry }
  photos: { key: string; value: PhotoRecord }
}
export interface Backup {
  format: 'grocery-shelf'
  version: 3
  exportedAt: string
  pantry: Pantry
  photos: { id: string; dataUrl: string }[]
}
export class ShelfRepository {
  private connection: Promise<IDBPDatabase<ShelfDB>>
  constructor(name = 'grocery-shelf-v1') {
    this.connection = openDB<ShelfDB>(name, 1, {
      upgrade(db) {
        db.createObjectStore('pantry')
        db.createObjectStore('photos', { keyPath: 'id' })
      },
    })
  }
  async read(): Promise<Pantry | undefined> {
    const db = await this.connection
    const tx = db.transaction('pantry', 'readwrite')
    try {
      const raw = await tx.store.get('household')
      const pantry = raw === undefined ? undefined : migratePantry(raw)
      if (raw && pantry && (raw.version !== 3 || raw.placements.some(row => !row.id))) await tx.store.put(pantry, 'household')
      await tx.done
      return pantry
    } catch (error) {
      try { tx.abort() } catch { /* The transaction may already have finished. */ }
      await tx.done.catch(() => undefined)
      throw error
    }
  }
  async save(pantry: Pantry, additions: PhotoRecord[] = [], removals: string[] = []): Promise<void> {
    validatePantry(pantry)
    const db = await this.connection
    const tx = db.transaction(['pantry', 'photos'], 'readwrite')
    const photos = tx.objectStore('photos')
    await Promise.all([...additions.map(photo => photos.put(photo)), ...removals.map(id => photos.delete(id))])
    for (const place of pantry.locations) {
      if (place.photoId && !await photos.get(place.photoId)) {
        tx.abort()
        await tx.done.catch(() => undefined)
        throw new Error('A storage photo is missing. Your previous pantry has been kept.')
      }
    }
    await tx.objectStore('pantry').put(pantry, 'household')
    await tx.done
  }
  async photo(id: string): Promise<Blob | undefined> {
    return (await (await this.connection).get('photos', id))?.data
  }
  async export(): Promise<Backup> {
    const db = await this.connection
    const tx = db.transaction(['pantry', 'photos'], 'readonly')
    const raw = await tx.objectStore('pantry').get('household')
    if (!raw) throw new Error('There is no saved pantry to export yet.')
    const pantry = migratePantry(raw)
    const records = await tx.objectStore('photos').getAll()
    await tx.done
    const referenced = new Set(pantry.locations.map(place => place.photoId).filter(Boolean))
    const photos = await Promise.all(records.filter(photo => referenced.has(photo.id)).map(async photo => ({
      id: photo.id, dataUrl: await blobToDataUrl(photo.data),
    })))
    if (photos.length !== referenced.size) throw new Error('A saved photo is missing. Please replace or remove it before exporting.')
    return { format: 'grocery-shelf', version: 3, exportedAt: new Date().toISOString(), pantry, photos }
  }
  async restore(input: unknown): Promise<Pantry> {
    const backup = parseBackup(input)
    const records = backup.photos.map(photo => ({ id: photo.id, data: dataUrlToBlob(photo.dataUrl) }))
    const db = await this.connection
    const tx = db.transaction(['pantry', 'photos'], 'readwrite')
    await tx.objectStore('photos').clear()
    await Promise.all(records.map(photo => tx.objectStore('photos').put(photo)))
    await tx.objectStore('pantry').put(backup.pantry, 'household')
    await tx.done
    return backup.pantry
  }
  async close() { (await this.connection).close() }
}
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read a saved photo.'))
    reader.readAsDataURL(blob)
  })
}
export function dataUrlToBlob(url: string): Blob {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(url)
  if (!match) throw new Error('A backup photo is not a supported image.')
  let bytes: string
  try { bytes = atob(match[2]) } catch { throw new Error('A backup photo has invalid image data.') }
  return new Blob([Uint8Array.from(bytes, ch => ch.charCodeAt(0))], { type: match[1] })
}
export function parseBackup(raw: unknown): Backup {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Choose a Grocery Shelf JSON backup.')
  const backup = raw as Omit<Partial<Backup>, 'version' | 'pantry'> & { version?: number; pantry?: unknown }
  if (backup.format !== 'grocery-shelf' || ![1, 2, 3].includes(backup.version ?? 0) || !Array.isArray(backup.photos)
    || typeof backup.exportedAt !== 'string' || !Number.isFinite(Date.parse(backup.exportedAt))) throw new Error('This is not a supported Grocery Shelf backup.')
  if (!backup.pantry || typeof backup.pantry !== 'object' || !('version' in backup.pantry)
    || backup.pantry.version !== backup.version) throw new Error('The backup and pantry versions do not match.')
  const pantry = migratePantry(backup.pantry)
  const ids = new Set<string>()
  for (const photo of backup.photos) {
    if (!photo || typeof photo.id !== 'string' || !photo.id || ids.has(photo.id) || typeof photo.dataUrl !== 'string') throw new Error('The backup contains invalid or duplicate photos.')
    dataUrlToBlob(photo.dataUrl)
    ids.add(photo.id)
  }
  if (pantry.locations.some(place => place.photoId && !ids.has(place.photoId))) throw new Error('The backup is missing a referenced storage photo.')
  return { format: 'grocery-shelf', version: 3, exportedAt: backup.exportedAt, pantry, photos: backup.photos }
}
export async function preparePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Choose a photo smaller than 25 MB.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => { throw new Error('This browser cannot open that image. Try a JPEG, PNG or WebP photo.') })
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare this photo.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not save this photo.')), 'image/jpeg', 0.82))
  } finally { URL.revokeObjectURL(url) }
}
