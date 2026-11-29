export const THEMES = ['obsidian', 'vellum', 'analogLight', 'analogDark'] as const
export type Theme = typeof THEMES[number]
export const UNITS = ['g', 'kg', 'ml', 'lt', 'unit'] as const
export type Unit = typeof UNITS[number]
export const LEVELS = ['empty', 'low', 'medium', 'high', 'full'] as const
export type Level = typeof LEVELS[number]
export const SCORES: Record<Level, number> = { empty: 0, low: 25, medium: 50, high: 75, full: 100 }
export const LEVEL_LABELS: Record<Level, string> = { empty: 'Empty', low: 'Low', medium: 'Medium', high: 'High', full: 'Full' }
export type StockMode = 'unknown' | 'level' | 'estimate' | 'exact'
export type StockStatus = 'unrecorded' | 'out' | 'low' | 'in'
export type ObservationAction = 'level' | 'exact' | 'restock' | 'use' | 'correction' | 'calibration'
export interface CatalogueEntry {
  name: string
  category: string
  categoryAlternatives: string[]
  legacyQuantity: string | null
  legacyStock: string | null
  legacyPantry: boolean
}
export interface Item {
  id: string
  name: string
  category: string
  mode: StockMode
  level: Level | null
  stockScore: number | null
  quantity: number | null
  unit: Unit | null
  /** Retained only for version 1 backup/history compatibility. */
  fullAmount: number | null
  lowAmount: number | null
  locationIds: string[]
  updatedAt: string | null
  notes: string
  imported: CatalogueEntry | null
}
export interface Location {
  id: string
  name: string
  kind: 'room' | 'space' | 'section'
  parentId: string | null
  photoId: string | null
  notes: string
}
export interface Observation {
  id: string
  itemId: string
  at: string
  action: ObservationAction
  mode: StockMode
  level: Level | null
  stockScore: number | null
  quantity: number | null
  unit: Unit | null
  /** Retained only for version 1 backup/history compatibility. */
  fullAmount: number | null
  lowAmount: number | null
  delta: number | null
}
export const CATEGORIES = ['Fruits & Vegetables', 'Grains & Bread', 'Dairy & Eggs', 'Spices', 'Dry Fruits & Seeds', 'Meat & Fish', 'Beverages', 'Home toiletries', 'Snacks', 'Oil', 'Sauce', 'Canned', 'Frozen', 'Uncategorised']
export const SHELF_CAPACITY = 8
export interface Cupboard { id: string; name: string }
export interface Shelf { id: string; cupboardId: string; rowNumber: number; category: string; capacity: 8 }
export interface Placement { id: string; itemId: string; shelfId: string; position: number }
export interface Pantry {
  version: 3
  cupboards: Cupboard[]
  shelves: Shelf[]
  placements: Placement[]
  theme: Theme
  items: Item[]
  locations: Location[]
  observations: Observation[]
}
export type PreviousPantry = Omit<Pantry, 'version' | 'cupboards' | 'shelves' | 'placements'> & { version: 2 }
export type LegacyPantry = Omit<PreviousPantry, 'version'> & { version: 1 }

export function uid(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)
}
export function unitFamily(unit: Unit): 'mass' | 'volume' | 'count' {
  return unit === 'g' || unit === 'kg' ? 'mass' : unit === 'ml' || unit === 'lt' ? 'volume' : 'count'
}
const factor = (unit: Unit) => unit === 'kg' || unit === 'lt' ? 1000 : 1
export function toBase(value: number, unit: Unit): number {
  if (!Number.isFinite(value) || value < 0) throw new Error('Enter a non-negative number.')
  if (unit === 'unit' && !Number.isInteger(value)) throw new Error('Individual units must be whole numbers.')
  const converted = Math.round(value * factor(unit) * 1e6) / 1e6
  if (!Number.isFinite(converted)) throw new Error('This quantity is too large.')
  return converted
}
export function fromBase(value: number, unit: Unit): number { return value / factor(unit) }
export function formatAmount(value: number, unit: Unit): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 }).format(fromBase(value, unit)) + ' ' + (unit === 'unit' ? (value === 1 ? 'unit' : 'units') : unit)
}
export function levelFromScore(score: number): Level {
  return score === 0 ? 'empty' : score <= 25 ? 'low' : score <= 60 ? 'medium' : score < 95 ? 'high' : 'full'
}
const scoreFromQuantity = (quantity: number, fullAmount: number | null) =>
  fullAmount ? Math.min(100, Math.round(quantity / fullAmount * 10000) / 100) : null

export function emptyItem(name = '', category = 'Uncategorised'): Item {
  return { id: uid(), name, category, mode: 'unknown', level: null, stockScore: null, quantity: null,
    unit: null, fullAmount: null, lowAmount: null, locationIds: [], updatedAt: null, notes: '', imported: null }
}
export function createInitialState(catalogue: CatalogueEntry[]): Pantry {
  const items = catalogue.map(row => ({ ...emptyItem(row.name, row.category), imported: row }))
  return { version: 3, theme: 'obsidian', items, ...initialArrangement(items), locations: [], observations: [] }
}
export function applyLevel(item: Item, level: Level, at = new Date().toISOString()): Item {
  return { ...item, mode: 'level', level, stockScore: SCORES[level], quantity: null, updatedAt: at }
}
export function applyExact(item: Item, amount: number, unit: Unit, at = new Date().toISOString()): Item {
  const quantity = toBase(amount, unit)
  const changedFamily = item.unit !== null && unitFamily(item.unit) !== unitFamily(unit)
  return { ...item, mode: 'exact', quantity, unit, stockScore: null,
    level: quantity === 0 ? 'empty' : null,
    fullAmount: changedFamily ? null : item.fullAmount,
    lowAmount: changedFamily ? null : item.lowAmount, updatedAt: at }
}
export function adjustQuantity(item: Item, amount: number, action: 'restock' | 'use', at = new Date().toISOString()): Item {
  if (item.quantity === null || !item.unit || !['exact', 'estimate'].includes(item.mode)) {
    throw new Error('Enter an exact total before adding or using quantities.')
  }
  const adjustment = toBase(amount, item.unit)
  if (adjustment === 0) throw new Error('Enter an amount greater than zero.')
  const quantity = Math.round((item.quantity + (action === 'restock' ? adjustment : -adjustment)) * 1e6) / 1e6
  if (!Number.isFinite(quantity)) throw new Error('This quantity is too large.')
  if (quantity < 0) throw new Error('Usage cannot exceed the amount currently recorded.')
  return { ...item, mode: item.mode === 'exact' ? 'exact' : 'estimate', quantity, stockScore: null,
    level: quantity === 0 ? 'empty' : null, updatedAt: at }
}
export function configureMeasurement(item: Item, unit: Unit | null, lowAmount: number | null): Item {
  if (lowAmount !== null && unit === null) throw new Error('Choose a unit for the low-stock limit.')
  if (lowAmount !== null && (!Number.isFinite(lowAmount) || lowAmount < 0)) throw new Error('The low-stock limit must be non-negative.')
  if (unit === 'unit' && lowAmount !== null && !Number.isInteger(lowAmount)) throw new Error('Individual units must be whole numbers.')
  const changedFamily = item.unit !== null && unit !== null && unitFamily(item.unit) !== unitFamily(unit)
  if ((item.mode === 'exact' || item.mode === 'estimate') && (changedFamily || unit === null)) {
    throw new Error('A recorded quantity needs a compatible unit. Enter a new exact total to change the measurement type.')
  }
  return { ...item, unit, lowAmount, fullAmount: changedFamily || unit === null ? null : item.fullAmount }
}
export function stockStatus(item: Item): StockStatus {
  if (item.mode === 'unknown') return 'unrecorded'
  if (item.mode === 'level') return item.level === 'empty' ? 'out' : item.level === 'low' ? 'low' : 'in'
  if (item.quantity === 0) return 'out'
  if (item.quantity !== null && item.lowAmount !== null && item.quantity <= item.lowAmount) return 'low'
  if (item.mode === 'estimate' && item.level === 'low' && item.lowAmount === null) return 'low'
  return 'in'
}
export function observe(item: Item, action: ObservationAction, delta: number | null = null): Observation {
  return { id: uid(), itemId: item.id, at: new Date().toISOString(), action, mode: item.mode,
    level: item.level, stockScore: item.stockScore, quantity: item.quantity, unit: item.unit,
    fullAmount: item.fullAmount, lowAmount: item.lowAmount, delta }
}
export function initialArrangement(items: Item[]): Pick<Pantry, 'cupboards' | 'shelves' | 'placements'> {
  const cupboard = { id: 'main-cupboard', name: 'The household cupboard' }
  const shelves: Shelf[] = [], placements: Placement[] = []
  const categories = [...new Set(items.map(item => item.category))].sort((a, b) => {
    const order = (value: string) => CATEGORIES.includes(value) ? CATEGORIES.indexOf(value) : CATEGORIES.length
    return order(a) - order(b) || a.localeCompare(b, 'en')
  })
  for (const category of categories) {
    const group = items.filter(item => item.category === category).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id))
    for (let offset = 0; offset < group.length; offset += SHELF_CAPACITY) {
      const rowNumber = shelves.length + 1
      const shelf: Shelf = { id: 'main-shelf-' + rowNumber, cupboardId: cupboard.id, rowNumber, category, capacity: 8 }
      shelves.push(shelf)
      group.slice(offset, offset + SHELF_CAPACITY).forEach((item, index) => placements.push({ id: 'placement-' + item.id, itemId: item.id, shelfId: shelf.id, position: index + 1 }))
    }
  }
  return { cupboards: [cupboard], shelves, placements }
}
function placeNewItem(pantry: Pantry, item: Item): Pantry {
  for (const shelf of [...pantry.shelves].sort((a, b) => a.rowNumber - b.rowNumber)) {
    if (shelf.category !== item.category) continue
    for (let position = 1; position <= SHELF_CAPACITY; position++) {
      if (!pantry.placements.some(row => row.shelfId === shelf.id && row.position === position)) {
        return { ...pantry, placements: [...pantry.placements, { id: 'placement-' + item.id, itemId: item.id, shelfId: shelf.id, position }] }
      }
    }
  }
  const shelf: Shelf = { id: uid(), cupboardId: pantry.cupboards[0].id,
    rowNumber: Math.max(0, ...pantry.shelves.map(row => row.rowNumber)) + 1, category: item.category, capacity: 8 }
  return { ...pantry, shelves: [...pantry.shelves, shelf], placements: [...pantry.placements, { id: 'placement-' + item.id, itemId: item.id, shelfId: shelf.id, position: 1 }] }
}
export function placementAddress(pantry: Pantry, itemId: string): string {
  const placement = pantry.placements.find(row => row.itemId === itemId)
  const shelf = pantry.shelves.find(row => row.id === placement?.shelfId)
  return shelf && placement ? 'Row ' + shelf.rowNumber + ' · Position ' + placement.position : 'Position unavailable'
}
export function moveItem(pantry: Pantry, itemId: string, shelfId: string, position: number): Pantry {
  const source = pantry.placements.find(row => row.itemId === itemId)
  if (!source || !pantry.shelves.some(row => row.id === shelfId) || !Number.isInteger(position) || position < 1 || position > SHELF_CAPACITY) {
    throw new Error('Choose a valid cupboard position.')
  }
  if (source.shelfId === shelfId && source.position === position) return pantry
  const occupant = pantry.placements.find(row => row.shelfId === shelfId && row.position === position)
  return { ...pantry, placements: pantry.placements.map(row => row.itemId === itemId
    ? { ...row, shelfId, position }
    : row.itemId === occupant?.itemId ? { ...row, shelfId: source.shelfId, position: source.position } : row) }
}
export function removeInventoryItem(pantry: Pantry, itemId: string): Pantry {
  return { ...pantry, items: pantry.items.filter(row => row.id !== itemId),
    placements: pantry.placements.filter(row => row.itemId !== itemId),
    observations: pantry.observations.filter(row => row.itemId !== itemId) }
}
export function replaceItem(pantry: Pantry, item: Item, action?: ObservationAction, delta: number | null = null): Pantry {
  const exists = pantry.items.some(row => row.id === item.id)
  const next = { ...pantry, items: exists ? pantry.items.map(row => row.id === item.id ? item : row) : [...pantry.items, item],
    observations: action ? [...pantry.observations, observe(item, action, delta)] : pantry.observations }
  return exists ? next : placeNewItem(next, item)
}
export function locationPath(id: string, locations: Location[]): string {
  const parts: string[] = []
  const visited = new Set<string>()
  let place = locations.find(row => row.id === id)
  while (place && !visited.has(place.id)) {
    visited.add(place.id)
    parts.unshift(place.name)
    place = locations.find(row => row.id === place!.parentId)
  }
  return parts.join(' / ')
}
export function isWithinLocation(id: string, ancestorId: string, locations: Location[]): boolean {
  const visited = new Set<string>()
  let current: string | null = id
  while (current && !visited.has(current)) {
    if (current === ancestorId) return true
    visited.add(current)
    current = locations.find(row => row.id === current)?.parentId ?? null
  }
  return false
}
export function deleteLocation(pantry: Pantry, id: string): Pantry {
  if (pantry.locations.some(row => row.parentId === id)) throw new Error('Remove child shelves or storage spaces before deleting this place.')
  if (pantry.items.some(item => item.locationIds.includes(id))) throw new Error('Remove or reassign item tags before deleting this place.')
  return { ...pantry, locations: pantry.locations.filter(row => row.id !== id) }
}
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string'
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const nullableAmount = (value: unknown) => value === null || finite(value)
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(text)
const unitOrNull = (value: unknown) => value === null || UNITS.includes(value as Unit)
const levelOrNull = (value: unknown) => value === null || LEVELS.includes(value as Level)
const modeValid = (value: unknown) => ['unknown', 'level', 'estimate', 'exact'].includes(value as string)
const timeValid = (value: unknown) => text(value) && Number.isFinite(Date.parse(value))
function assertRecord(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
function validateRecords(raw: unknown, version: 1 | 2 | 3): asserts raw is Pantry | PreviousPantry | LegacyPantry {
  assertRecord(isRecord(raw) && raw.version === version && THEMES.includes(raw.theme as Theme), 'This backup is not a supported Grocery Shelf pantry.')
  assertRecord(Array.isArray(raw.items) && Array.isArray(raw.locations) && Array.isArray(raw.observations), 'The backup is missing pantry records.')
  const ids = new Set<string>()
  for (const row of raw.items) {
    assertRecord(isRecord(row) && text(row.id) && row.id.length > 0 && text(row.name) && row.name.trim().length > 0
      && text(row.category) && modeValid(row.mode) && levelOrNull(row.level) && nullableAmount(row.stockScore)
      && nullableAmount(row.quantity) && unitOrNull(row.unit) && nullableAmount(row.fullAmount)
      && nullableAmount(row.lowAmount) && strings(row.locationIds) && text(row.notes)
      && (row.updatedAt === null || timeValid(row.updatedAt)), 'A backup item has invalid fields.')
    assertRecord(!ids.has(row.id), 'The backup contains duplicate item IDs.')
    ids.add(row.id)
    assertRecord(row.stockScore === null || (row.stockScore as number) <= 100, 'A stock score is outside 0–100.')
    assertRecord(row.fullAmount === null || (row.fullAmount as number) > 0, 'A usual full amount must be greater than zero.')
    assertRecord((row.quantity === null && row.fullAmount === null && row.lowAmount === null) || row.unit !== null, 'A quantity is missing its unit.')
    if (row.unit === 'unit') { assertRecord([row.fullAmount, row.lowAmount].every(n => n === null || Number.isInteger(n)), 'Counted reference amounts must be whole numbers.'); if (row.mode === 'exact') assertRecord(row.quantity === null || Number.isInteger(row.quantity), 'Exact counted units must be whole numbers.') }
    if (row.mode === 'unknown') assertRecord(row.quantity === null && row.level === null && row.stockScore === null, 'Unrecorded stock has conflicting quantities.')
    if (row.mode === 'exact' || row.mode === 'estimate') {
      assertRecord(finite(row.quantity) && row.unit !== null, 'A recorded total is missing its amount.')
      if (version === 1) {
        const expected = scoreFromQuantity(row.quantity as number, row.fullAmount as number | null)
        assertRecord(row.stockScore === expected, 'A stock score does not match its quantity and full amount.')
      } else if (row.mode === 'exact') {
        assertRecord(row.stockScore === null && row.level === (row.quantity === 0 ? 'empty' : null), 'An exact total cannot have a derived stock level.')
      }
    }
    if (row.mode === 'level') {
      assertRecord(row.level !== null && row.stockScore === SCORES[row.level as Level], 'A stock level and score disagree.')
      const expected = version === 1
        ? row.unit && row.fullAmount !== null ? Math.round((row.fullAmount as number) * (row.stockScore as number) / 100 * 1e6) / 1e6 : row.unit && row.level === 'empty' ? 0 : null
        : null
      assertRecord(row.quantity === expected, version === 1 ? 'An estimated quantity does not match its stock level.' : 'A rough stock level cannot include a physical quantity.')
    }
    if (row.imported !== null) {
      assertRecord(isRecord(row.imported) && text(row.imported.name) && text(row.imported.category)
        && strings(row.imported.categoryAlternatives) && (row.imported.legacyQuantity === null || text(row.imported.legacyQuantity))
        && (row.imported.legacyStock === null || text(row.imported.legacyStock)) && typeof row.imported.legacyPantry === 'boolean', 'An imported catalogue hint is invalid.')
    }
  }
  const locationIds = new Set<string>()
  for (const row of raw.locations) {
    assertRecord(isRecord(row) && text(row.id) && row.id.length > 0 && text(row.name) && row.name.trim().length > 0
      && ['room', 'space', 'section'].includes(row.kind as string) && (row.parentId === null || text(row.parentId))
      && (row.photoId === null || text(row.photoId)) && text(row.notes), 'A storage place has invalid fields.')
    assertRecord(!locationIds.has(row.id), 'The backup contains duplicate place IDs.')
    locationIds.add(row.id)
  }
  const pantry = raw as unknown as Pantry
  for (const place of pantry.locations) {
    const parent = pantry.locations.find(row => row.id === place.parentId)
    assertRecord(place.kind === 'room' ? place.parentId === null : parent?.kind === (place.kind === 'space' ? 'room' : 'space'), 'A storage place has an invalid parent.')
  }
  for (const item of pantry.items) assertRecord(item.locationIds.every(id => locationIds.has(id)), 'An item points to a missing storage place.')
  const observationIds = new Set<string>()
  for (const row of raw.observations) {
    assertRecord(isRecord(row) && text(row.id) && !observationIds.has(row.id) && text(row.itemId) && ids.has(row.itemId)
      && timeValid(row.at) && ['level', 'exact', 'restock', 'use', 'correction', 'calibration'].includes(row.action as string)
      && modeValid(row.mode) && levelOrNull(row.level) && nullableAmount(row.stockScore) && nullableAmount(row.quantity)
      && unitOrNull(row.unit) && nullableAmount(row.fullAmount) && nullableAmount(row.lowAmount)
      && (row.delta === null || typeof row.delta === 'number' && Number.isFinite(row.delta)), 'A stock observation has invalid fields.')
    assertRecord(row.stockScore === null || (row.stockScore as number) <= 100, 'A historical stock score is outside 0–100.')
    assertRecord(row.quantity === null || row.unit !== null, 'A historical quantity is missing its unit.')
    assertRecord(row.mode !== 'exact' || row.unit !== 'unit' || row.quantity === null || Number.isInteger(row.quantity), 'An exact historical count must be a whole number.')
    observationIds.add(row.id)
  }
}
export function validatePantry(raw: unknown): Pantry {
  validateRecords(raw, 3)
  const pantry = raw as Pantry
  assertRecord(Array.isArray(pantry.cupboards) && pantry.cupboards.length === 1 && Array.isArray(pantry.shelves)
    && Array.isArray(pantry.placements), 'The backup is missing its cupboard arrangement.')
  const cupboard = pantry.cupboards[0]
  assertRecord(isRecord(cupboard) && text(cupboard.id) && cupboard.id.length > 0 && text(cupboard.name) && cupboard.name.trim(), 'A cupboard has invalid fields.')
  const shelfIds = new Set<string>(), rowNumbers = new Set<number>()
  for (const shelf of pantry.shelves) {
    assertRecord(isRecord(shelf) && text(shelf.id) && shelf.id.length > 0 && shelf.cupboardId === cupboard.id
      && Number.isInteger(shelf.rowNumber) && shelf.rowNumber > 0 && shelf.capacity === SHELF_CAPACITY
      && text(shelf.category) && shelf.category.trim(), 'A cupboard row has invalid fields.')
    assertRecord(!shelfIds.has(shelf.id) && !rowNumbers.has(shelf.rowNumber), 'The backup contains duplicate cupboard rows.')
    shelfIds.add(shelf.id); rowNumbers.add(shelf.rowNumber)
  }
  const itemIds = new Set(pantry.items.map(item => item.id)), placedIds = new Set<string>(), placementIds = new Set<string>(), slots = new Set<string>()
  for (const placement of pantry.placements) {
    assertRecord(isRecord(placement) && text(placement.id) && placement.id.length > 0 && itemIds.has(placement.itemId) && shelfIds.has(placement.shelfId)
      && Number.isInteger(placement.position) && placement.position >= 1 && placement.position <= SHELF_CAPACITY, 'An item has an invalid cupboard position.')
    const slot = placement.shelfId + ':' + placement.position
    assertRecord(!placementIds.has(placement.id) && !placedIds.has(placement.itemId) && !slots.has(slot), 'The backup contains duplicate cupboard positions.')
    placementIds.add(placement.id); placedIds.add(placement.itemId); slots.add(slot)
  }
  assertRecord(placedIds.size === itemIds.size, 'Every item must have one cupboard position.')
  return pantry
}
/** Keep earlier stock semantics and historical snapshots; arrange older pantries once. */
export function migratePantry(raw: unknown): Pantry {
  if (isRecord(raw) && raw.version === 3) {
    // Preserve positions written during the POC upgrade before explicit placement IDs were added.
    if (Array.isArray(raw.placements) && raw.placements.some(row => isRecord(row) && row.id === undefined)) {
      return validatePantry({ ...raw, placements: raw.placements.map(row => isRecord(row) && row.id === undefined ? { ...row, id: 'placement-' + row.itemId } : row) })
    }
    return validatePantry(raw)
  }
  const version = isRecord(raw) && raw.version === 2 ? 2 : 1
  validateRecords(raw, version)
  const previous = raw as PreviousPantry | LegacyPantry
  const items: Item[] = version === 2 ? previous.items : previous.items.map(item => {
    if (item.mode === 'level' && item.quantity !== null) return { ...item, mode: 'estimate' }
    if (item.mode === 'exact') return { ...item, stockScore: null, level: item.quantity === 0 ? 'empty' : null }
    return { ...item }
  })
  return validatePantry({ ...previous, version: 3, items, ...initialArrangement(items) })
}
