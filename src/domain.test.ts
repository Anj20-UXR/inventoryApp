import { describe, expect, it } from 'vitest'
import catalogue from './data/catalogue.json'
import { adjustQuantity, applyExact, applyLevel, configureMeasurement, createInitialState, deleteLocation, emptyItem, fromBase, isWithinLocation, locationPath, initialArrangement, placementAddress, moveItem, removeInventoryItem, migratePantry, observe, replaceItem, stockStatus, toBase, validatePantry, type Item, type LegacyPantry, type Location } from './domain'

const at = '2026-10-10T10:00:00.000Z'
function legacyItem(): Item {
  return { ...emptyItem('Rice'), mode: 'level', level: 'medium', stockScore: 50,
    quantity: 500, unit: 'g', fullAmount: 1000, updatedAt: at }
}
function legacyPantry(): LegacyPantry {
  const item = legacyItem()
  return { ...createInitialState([]), version: 1, items: [item], observations: [observe(item, 'level')] }
}
describe('simple stock readings', () => {
  it('stores numeric levels without quantities, even with a saved legacy reference', () => {
    const low = applyLevel(legacyItem(), 'low', at)
    expect(low.stockScore).toBe(25); expect(low.quantity).toBeNull(); expect(stockStatus(low)).toBe('low')
    expect(applyLevel(low, 'medium').stockScore).toBe(50); expect(applyLevel(low, 'high').stockScore).toBe(75)
    expect(stockStatus(applyLevel(low, 'empty'))).toBe('out')
    expect(applyLevel(low, 'full').stockScore).toBe(100)
    expect(validatePantry(replaceItem(createInitialState([]), low))).toBeTruthy()
  })
  it('uses the latest rough or exact reading and preserves earlier checks', () => {
    const exact = applyExact(emptyItem('Rice'), 600, 'g', at)
    const medium = applyLevel(exact, 'medium')
    const refined = applyExact(medium, 400, 'g')
    const pantry = replaceItem(replaceItem(replaceItem(createInitialState([]), exact, 'exact'), medium, 'level'), refined, 'exact')
    expect(exact.fullAmount).toBeNull(); expect(exact.stockScore).toBeNull()
    expect(medium.quantity).toBeNull(); expect(refined.quantity).toBe(400)
    expect(pantry.observations.map(row => row.quantity)).toEqual([600, null, 400])
    expect(pantry.observations.map(row => row.action)).toEqual(['exact', 'level', 'exact'])
    expect(validatePantry(pantry)).toBeTruthy()
  })
  it('does not infer levels or cap exact amounts from old baselines', () => {
    const item = applyExact(legacyItem(), 2, 'kg')
    expect(item.quantity).toBe(2000); expect(item.stockScore).toBeNull(); expect(item.level).toBeNull()
    expect(stockStatus(item)).toBe('in')
    expect(item.fullAmount).toBe(1000)
  })
  it('applies an optional low-stock limit and gives zero priority', () => {
    const item = configureMeasurement(emptyItem('Milk'), 'lt', 200)
    expect(stockStatus(applyExact(item, .2, 'lt'))).toBe('low')
    expect(stockStatus(applyExact(item, .201, 'lt'))).toBe('in')
    expect(stockStatus(applyExact(item, 0, 'lt'))).toBe('out')
    expect(stockStatus(applyExact(emptyItem('Milk'), .001, 'lt'))).toBe('in')
    expect(stockStatus(applyLevel(item, 'medium'))).toBe('in')
  })
  it('converts compatible units and requires a new total to change measurement type', () => {
    const item = applyExact(configureMeasurement(emptyItem('Rice'), 'kg', 250), .6, 'kg')
    const grams = configureMeasurement(item, 'g', 250)
    expect(grams.quantity).toBe(600); expect(fromBase(grams.quantity!, 'g')).toBe(600)
    expect(toBase(1.5, 'lt')).toBe(1500)
    expect(() => configureMeasurement(item, 'lt', null)).toThrow(/new exact total/)
    const changed = applyExact(item, 1, 'lt')
    expect(changed.quantity).toBe(1000); expect(changed.lowAmount).toBeNull()
  })
  it('rejects negative, invalid, overflowing and fractional counted amounts', () => {
    for (const amount of [-1, NaN, Infinity, 1e308]) expect(() => toBase(amount, 'kg')).toThrow()
    expect(() => toBase(.5, 'unit')).toThrow(/whole/)
    expect(() => configureMeasurement(emptyItem(), 'kg', -1)).toThrow(/non-negative/)
    expect(() => configureMeasurement(emptyItem(), null, 1)).toThrow(/unit/)
  })
  it('adjusts exact totals and rejects unavailable amounts and excessive usage', () => {
    const item = applyExact(emptyItem('Rice'), 1, 'kg')
    const added = adjustQuantity(item, .1, 'restock')
    expect(added.quantity).toBe(1100); expect(added.mode).toBe('exact')
    expect(adjustQuantity(added, .2, 'use').quantity).toBe(900)
    expect(() => adjustQuantity(added, 2, 'use')).toThrow(/exceed/)
    expect(() => adjustQuantity(added, 0, 'restock')).toThrow(/greater/)
    expect(() => adjustQuantity(applyLevel(item, 'medium'), 1, 'restock')).toThrow(/exact total/)
    expect(() => adjustQuantity(emptyItem(), 1, 'use')).toThrow(/exact total/)
  })
  it('keeps legacy estimates estimated after optional adjustments', () => {
    const item = migratePantry(legacyPantry()).items[0]
    const added = adjustQuantity(item, .1, 'restock')
    expect(added.quantity).toBe(500.1); expect(added.mode).toBe('estimate')
    expect(added.stockScore).toBeNull()
    expect(validatePantry(replaceItem(createInitialState([]), added))).toBeTruthy()
  })
  it('does not create a stock check when only metadata changes', () => {
    const item = applyExact(emptyItem('Rice'), 600, 'g', at)
    const pantry = replaceItem(createInitialState([]), item, 'exact')
    const updated = replaceItem(pantry, { ...item, notes: 'New container' })
    expect(updated.observations).toEqual(pantry.observations)
    expect(updated.items[0].updatedAt).toBe(at)
  })
  it('records explicit signed deltas separately from rough checks', () => {
    const item = applyExact(emptyItem('Rice'), 1, 'kg')
    const pantry = replaceItem(replaceItem(createInitialState([]), item, 'exact'), adjustQuantity(item, .1, 'use'), 'use', -100)
    expect(pantry.observations[1].delta).toBe(-100); expect(pantry.observations[1].quantity).toBe(900)
    expect(validatePantry(pantry)).toEqual(pantry)
  })
})
describe('catalogue, migrations and validation', () => {
  it('loads 121 distinct names with unverified quantities kept as hints', () => {
    const pantry = createInitialState(catalogue)
    expect(pantry.version).toBe(3); expect(pantry.items).toHaveLength(121)
    expect(new Set(pantry.items.map(row => row.name.toLocaleLowerCase())).size).toBe(121)
    expect(pantry.items.every(row => row.quantity === null && row.mode === 'unknown')).toBe(true)
    expect(pantry.items.find(row => row.name === 'Red Onion')?.imported?.legacyQuantity).toBe('500')
    expect(pantry.items.find(row => row.name === 'Eggs')?.imported?.categoryAlternatives).toContain('Meat & Fish')
    expect(validatePantry(pantry)).toEqual(pantry)
  })
  it('migrates legacy level quantities without inventing precision or changing history', () => {
    const legacy = legacyPantry(), original = structuredClone(legacy)
    const next = migratePantry(legacy)
    expect(next.version).toBe(3); expect(next.items[0].mode).toBe('estimate')
    expect(next.items[0].quantity).toBe(500); expect(next.items[0].fullAmount).toBe(1000)
    expect(next.items[0].updatedAt).toBe(at); expect(next.observations).toEqual(original.observations)
    expect(legacy).toEqual(original)
  })
  it('preserves exact readings and fractional legacy estimates through migration', () => {
    const legacy = legacyPantry()
    legacy.items[0] = { ...legacy.items[0], mode: 'exact', quantity: 600, stockScore: 60 }
    legacy.items.push({ ...legacyItem(), id: 'eggs', name: 'Eggs', unit: 'unit', quantity: .75, fullAmount: 3, level: 'low', stockScore: 25 })
    const next = migratePantry(legacy)
    expect(next.items[0].mode).toBe('exact'); expect(next.items[0].quantity).toBe(600); expect(next.items[0].stockScore).toBeNull()
    expect(next.items[1].mode).toBe('estimate'); expect(next.items[1].quantity).toBe(.75)
    expect(stockStatus(next.items[1])).toBe('low')
    expect(migratePantry(next)).toEqual(next)
  })
  it('rejects invalid legacy scores and unsupported versions before migration', () => {
    const legacy = legacyPantry()
    expect(() => migratePantry({ ...legacy, items: [{ ...legacy.items[0], quantity: 750 }] })).toThrow(/does not match/)
    expect(() => migratePantry({ ...legacy, version: 4 })).toThrow(/supported/)
  })
  it('rejects conflicting current readings, duplicate IDs, and missing units', () => {
    const pantry = replaceItem(createInitialState([]), applyLevel(emptyItem('Rice'), 'low'))
    expect(() => validatePantry({ ...pantry, items: [{ ...pantry.items[0], stockScore: 75 }] })).toThrow(/disagree/)
    expect(() => validatePantry({ ...pantry, items: [{ ...pantry.items[0], quantity: 250, unit: 'g' }] })).toThrow(/physical quantity/)
    expect(() => validatePantry({ ...pantry, items: [pantry.items[0], pantry.items[0]] })).toThrow(/duplicate/)
    expect(() => validatePantry(replaceItem(createInitialState([]), { ...applyExact(emptyItem('Milk'), 1, 'lt'), unit: null }))).toThrow(/unit/)
    expect(() => validatePantry(replaceItem(createInitialState([]), { ...applyExact(emptyItem('Rice'), 1, 'kg'), stockScore: 100 }))).toThrow(/derived/)
  })
})
describe('storage locations', () => {
  it('includes descendants in filters, keeps one household quantity and protects referenced places', () => {
    const locations: Location[] = [
      { id: 'room', name: 'Dining room', kind: 'room', parentId: null, photoId: null, notes: '' },
      { id: 'space', name: 'Cupboard 3', kind: 'space', parentId: 'room', photoId: null, notes: '' },
      { id: 'shelf', name: 'Shelf 2', kind: 'section', parentId: 'space', photoId: null, notes: '' },
    ]
    const item = { ...applyExact(emptyItem('Rice'), 1, 'kg'), locationIds: ['room', 'shelf'] }
    const pantry = { ...replaceItem(createInitialState([]), item), locations }
    expect(locationPath('shelf', locations)).toBe('Dining room / Cupboard 3 / Shelf 2')
    expect(isWithinLocation('shelf', 'room', locations)).toBe(true)
    expect(isWithinLocation('room', 'shelf', locations)).toBe(false)
    expect(pantry.items[0].quantity).toBe(1000); expect(validatePantry(pantry)).toEqual(pantry)
    expect(() => deleteLocation(pantry, 'space')).toThrow(/child/)
    expect(() => deleteLocation(pantry, 'shelf')).toThrow(/tags/)
  })
})

describe('stable virtual cupboard arrangement', () => {
  it('gives every catalogue item one deterministic position across 20 category rows', () => {
    const pantry = createInitialState(catalogue)
    expect(pantry.shelves).toHaveLength(20)
    expect(pantry.shelves.map(row => row.rowNumber)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    expect(pantry.placements).toHaveLength(121)
    expect(new Set(pantry.placements.map(row => row.id)).size).toBe(121)
    expect(new Set(pantry.placements.map(row => row.itemId)).size).toBe(121)
    expect(new Set(pantry.placements.map(row => row.shelfId + ':' + row.position)).size).toBe(121)
    expect(initialArrangement([...pantry.items].reverse())).toEqual(initialArrangement(pantry.items))
    for (const shelf of pantry.shelves) {
      const names = pantry.placements.filter(row => row.shelfId === shelf.id).sort((a,b) => a.position - b.position).map(place => pantry.items.find(item => item.id === place.itemId)!.name)
      expect(names).toEqual([...names].sort((a,b) => a.localeCompare(b, 'en')))
    }
  })
  it('swaps occupied slots atomically without changing items, timestamps or observations', () => {
    const first = applyExact(emptyItem('Rice', 'Grains & Bread'), 600, 'g', at)
    const second = applyLevel(emptyItem('Milk', 'Dairy & Eggs'), 'low', at)
    const pantry = replaceItem(replaceItem(createInitialState([]), first, 'exact'), second, 'level')
    const [a, b] = pantry.placements
    const moved = moveItem(pantry, a.itemId, b.shelfId, b.position)
    expect(moved.items).toBe(pantry.items); expect(moved.observations).toBe(pantry.observations)
    expect(moved.placements.find(row => row.itemId === a.itemId)).toEqual({ ...a, shelfId: b.shelfId, position: b.position })
    expect(moved.placements.find(row => row.itemId === b.itemId)).toEqual({ ...b, shelfId: a.shelfId, position: a.position })
    expect(validatePantry(moved)).toBe(moved)
    expect(pantry.placements).toEqual([a, b])
    expect(moveItem(moved, a.itemId, b.shelfId, b.position)).toBe(moved)
  })
  it('leaves vacancies after deletion, fills category holes, and appends without renumbering', () => {
    let pantry = createInitialState([])
    for (let index = 0; index < 9; index++) pantry = replaceItem(pantry, emptyItem('Grain ' + index, 'Grains & Bread'))
    expect(pantry.shelves).toHaveLength(2)
    const old = structuredClone(pantry)
    pantry = removeInventoryItem(pantry, pantry.items[2].id)
    expect(pantry.shelves).toEqual(old.shelves)
    const newItem = emptyItem('Lentils', 'Grains & Bread')
    pantry = replaceItem(pantry, newItem)
    expect(pantry.placements.find(row => row.itemId === newItem.id)).toEqual({ ...old.placements[2], id: 'placement-' + newItem.id, itemId: newItem.id })
    for (const placement of old.placements.filter(row => row.itemId !== old.items[2].id)) expect(pantry.placements).toContainEqual(placement)
    expect(validatePantry(pantry)).toBe(pantry)
  })
  it('moves to a vacant slot and preserves placement after stock and category edits', () => {
    const item = emptyItem('Rice', 'Grains & Bread')
    const initial = replaceItem(createInitialState([]), item)
    const moved = moveItem(initial, item.id, initial.shelves[0].id, 8)
    const next = replaceItem(moved, { ...applyExact(item, 1, 'kg'), category: 'Another category' }, 'exact')
    expect(next.placements).toEqual(moved.placements)
    expect(next.shelves).toEqual(initial.shelves)
    expect(placementAddress(next, item.id)).toBe('Row 1 · Position 8')
    expect(() => moveItem(next, item.id, 'missing', 1)).toThrow(/valid/)
    expect(() => moveItem(next, item.id, initial.shelves[0].id, 9)).toThrow(/valid/)
  })
  it('upgrades version 2 once while keeping stock, references, theme, IDs and history', () => {
    const seed = replaceItem(createInitialState([]), applyExact(emptyItem('Rice'), 600, 'g', at), 'exact')
    const previous = { version: 2, theme: 'vellum', items: seed.items, observations: seed.observations, locations: seed.locations }
    const next = migratePantry(previous)
    expect(next.version).toBe(3); expect(next.items).toEqual(previous.items)
    expect(next.observations).toEqual(previous.observations); expect(next.theme).toBe('vellum')
    const moved = moveItem(next, next.items[0].id, next.shelves[0].id, 7)
    expect(migratePantry(moved)).toEqual(moved)
    expect(placementAddress(moved, next.items[0].id)).toBe('Row 1 · Position 7')
  })
  it('rejects missing, duplicated, out-of-range and dangling placements', () => {
    const pantry = createInitialState(catalogue), first = pantry.placements[0]
    for (const placements of [
      pantry.placements.slice(1),
      [...pantry.placements, first],
      pantry.placements.map((row, i) => i === 0 ? { ...row, position: 0 } : row),
      pantry.placements.map((row, i) => i === 0 ? { ...row, shelfId: 'missing' } : row),
      pantry.placements.map((row, i) => i === 1 ? { ...row, shelfId: first.shelfId, position: first.position } : row),
    ]) expect(() => validatePantry({ ...pantry, placements })).toThrow(/position/)
    expect(() => validatePantry({ ...pantry, shelves: [...pantry.shelves, pantry.shelves[0]] })).toThrow(/duplicate/)
  })
})

it('preserves an interim version 3 arrangement when assigning missing placement IDs', () => {
  const initial = createInitialState(catalogue)
  const first = initial.placements[0]
  const moved = moveItem(initial, first.itemId, initial.shelves[1].id, 8)
  const interim = { ...moved, placements: moved.placements.map(row => ({ itemId: row.itemId, shelfId: row.shelfId, position: row.position })) }
  expect(migratePantry(interim)).toEqual(moved)
  expect(() => validatePantry({ ...moved, placements: moved.placements.map((row, index) => index === 1 ? { ...row, id: moved.placements[0].id } : row) })).toThrow(/duplicate/)
})
