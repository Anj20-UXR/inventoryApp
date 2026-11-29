import { Buffer } from 'node:buffer'
import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { applyLevel, createInitialState, emptyItem, moveItem, replaceItem, uid } from './domain'
import { ShelfRepository, dataUrlToBlob, parseBackup, type Backup } from './storage'
const repositories: ShelfRepository[] = []
beforeAll(() => {
  vi.stubGlobal('FileReader', class {
    result: string | null = null
    onload?: () => void
    onerror?: () => void
    readAsDataURL(blob: Blob) {
      blob.arrayBuffer().then(buffer => { this.result = 'data:' + blob.type + ';base64,' + Buffer.from(buffer).toString('base64'); this.onload?.() }).catch(() => this.onerror?.())
    }
  })
})
afterEach(async () => { await Promise.all(repositories.splice(0).map(repo => repo.close())) })
function makeRepository(name = 'test-' + uid()) { const repo = new ShelfRepository(name); repositories.push(repo); return repo }
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1cAAAAASUVORK5CYII='
describe('persistence and backup', () => {
  it('persists across a fresh database connection', async () => {
    const name = 'test-' + uid(), repo = makeRepository(name)
    const pantry = replaceItem(createInitialState([]), applyLevel(emptyItem('Rice'), 'high'), 'level')
    await repo.save(pantry)
    expect(await makeRepository(name).read()).toEqual(pantry)
  })
  it('round-trips photo bytes, location tags and stock observations', async () => {
    const repo = makeRepository(), pantry = replaceItem(createInitialState([]), applyLevel(emptyItem('Rice'), 'low'), 'level')
    pantry.locations.push({ id: 'kitchen', name: 'Kitchen', kind: 'room', parentId: null, photoId: 'photo', notes: '' })
    pantry.items[0].locationIds = ['kitchen']
    await repo.save(pantry, [{ id: 'photo', data: dataUrlToBlob(image) }])
    const backup = await repo.export(), destination = makeRepository()
    expect(backup.photos).toHaveLength(1); expect(await destination.restore(backup)).toEqual(pantry)
    expect(await destination.read()).toEqual(pantry)
    expect(await (await destination.photo('photo'))?.arrayBuffer()).toEqual(await dataUrlToBlob(image).arrayBuffer())
  })
  it('migrates a saved version 1 pantry in place without changing photo bytes or history', async () => {
    const name = 'test-' + uid(), repo = makeRepository(name)
    await repo.read()
    const item = { ...emptyItem('Rice'), mode: 'level', level: 'medium', stockScore: 50, quantity: 500, unit: 'g', fullAmount: 1000 }
    const legacy = { ...createInitialState([]), version: 1, items: [item],
      locations: [{ id: 'room', name: 'Kitchen', kind: 'room', parentId: null, photoId: 'photo', notes: '' }] }
    const db = await openDB(name, 1)
    await db.put('pantry', legacy, 'household')
    await db.put('photos', { id: 'photo', data: dataUrlToBlob(image) })
    const next = await repo.read()
    expect(next?.version).toBe(3); expect(next?.items[0].mode).toBe('estimate')
    expect(next?.items[0].quantity).toBe(500); expect((await db.get('pantry', 'household')).version).toBe(3)
    expect(await (await repo.photo('photo'))?.arrayBuffer()).toEqual(await dataUrlToBlob(image).arrayBuffer())
    db.close()
  })
  it('accepts legacy JSON backups and exports the new version with references intact', async () => {
    const item = { ...emptyItem('Rice'), mode: 'exact', quantity: 600, unit: 'g', fullAmount: 1000, stockScore: 60, level: 'medium' }
    const legacy = { format: 'grocery-shelf', version: 1, exportedAt: new Date().toISOString(),
      pantry: { ...createInitialState([]), version: 1, items: [item] }, photos: [] }
    const repo = makeRepository()
    await repo.restore(legacy)
    const backup = await repo.export()
    expect(backup.version).toBe(3); expect(backup.pantry.version).toBe(3)
    expect(backup.pantry.items[0].fullAmount).toBe(1000); expect(backup.pantry.items[0].mode).toBe('exact')
    expect(() => parseBackup({ ...legacy, version: 2 })).toThrow(/versions/)
  })
  it('does not replace a corrupt stored pantry with a seed or partial migration', async () => {
    const name = 'test-' + uid(), repo = makeRepository(name)
    await repo.read()
    const db = await openDB(name, 1)
    const broken = { version: 1, theme: 'obsidian', items: [{ id: 'broken' }], locations: [], observations: [] }
    await db.put('pantry', broken, 'household')
    await expect(repo.read()).rejects.toThrow(/invalid/)
    expect(await db.get('pantry', 'household')).toEqual(broken)
    db.close()
  })
  it('rejects corrupt backups before replacing existing data', async () => {
    const repo = makeRepository(), original = replaceItem(createInitialState([]), applyLevel(emptyItem('Milk'), 'medium'))
    await repo.save(original)
    const backup: Backup = { format: 'grocery-shelf', version: 3, exportedAt: new Date().toISOString(), pantry: { ...createInitialState([]), locations: [{ id: 'room', name: 'Dining', kind: 'room', parentId: null, notes: '', photoId: 'missing' }] }, photos: [] }
    await expect(repo.restore(backup)).rejects.toThrow(/missing/)
    expect(await repo.read()).toEqual(original); expect(() => parseBackup({ ...backup, version: 4 })).toThrow(/supported/)
  })
  it('rolls back a save if a referenced photo is missing', async () => {
    const repo = makeRepository(), original = createInitialState([])
    await repo.save(original)
    const broken = { ...original, locations: [{ id: 'room', name: 'Kitchen', kind: 'room' as const, parentId: null, photoId: 'missing', notes: '' }] }
    await expect(repo.save(broken)).rejects.toThrow(/missing/); expect(await repo.read()).toEqual(original)
  })
  it('rejects remote URLs and unsupported photo payloads', () => {
    expect(() => dataUrlToBlob('https://example.com/photo.png')).toThrow(/supported/)
    expect(() => dataUrlToBlob('data:image/svg+xml;base64,AAAA')).toThrow(/supported/)
  })
})

describe('version 3 cupboard persistence', () => {
  it('persists a version 2 migration once and retains a later manual position', async () => {
    const name = 'test-' + uid(), repo = makeRepository(name)
    await repo.read()
    const db = await openDB(name, 1)
    const item = applyLevel(emptyItem('Rice'), 'medium')
    const previous = { version: 2, theme: 'analogDark', items: [item], locations: [], observations: [] }
    await db.put('pantry', previous, 'household')
    const upgraded = (await repo.read())!
    expect(upgraded.version).toBe(3)
    expect(await db.get('pantry', 'household')).toEqual(upgraded)
    const moved = moveItem(upgraded, item.id, upgraded.shelves[0].id, 8)
    await repo.save(moved)
    expect(await makeRepository(name).read()).toEqual(moved)
    expect((await repo.export()).pantry.placements).toEqual(moved.placements)
    db.close()
  })
  it('round-trips a swap and rejects malformed arrangements without touching saved state', async () => {
    const repo = makeRepository(), destination = makeRepository()
    const initial = replaceItem(replaceItem(createInitialState([]), emptyItem('Rice'), 'level'), emptyItem('Milk'))
    const [first, second] = initial.placements
    const swapped = moveItem(initial, first.itemId, second.shelfId, second.position)
    await repo.save(swapped)
    const backup = await repo.export()
    expect(backup.version).toBe(3)
    await destination.restore(backup)
    expect(await destination.read()).toEqual(swapped)
    await expect(destination.restore({ ...backup, pantry: { ...backup.pantry, placements: [] } })).rejects.toThrow(/position/)
    expect(await destination.read()).toEqual(swapped)
    const failed = { ...moveItem(swapped, first.itemId, first.shelfId, 8), locations: [{ id: 'room', name: 'Kitchen', kind: 'room' as const, parentId: null, photoId: 'missing', notes: '' }] }
    await expect(repo.save(failed)).rejects.toThrow(/photo/)
    expect(await repo.read()).toEqual(swapped)
  })
})

it('saves normalized placement IDs without rearranging interim version 3 data', async () => {
  const name = 'test-' + uid(), repo = makeRepository(name)
  await repo.read()
  const initial = replaceItem(createInitialState([]), emptyItem('Rice'))
  const moved = moveItem(initial, initial.items[0].id, initial.shelves[0].id, 8)
  const interim = { ...moved, placements: moved.placements.map(row => ({ itemId: row.itemId, shelfId: row.shelfId, position: row.position })) }
  const db = await openDB(name, 1)
  await db.put('pantry', interim, 'household')
  expect(await repo.read()).toEqual(moved)
  expect(await db.get('pantry', 'household')).toEqual(moved)
  db.close()
})
