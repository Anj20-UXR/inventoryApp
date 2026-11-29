import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Pantry } from '../src/domain'

const photo = fileURLToPath(new URL('./fixtures/storage.png', import.meta.url))
const row = (page: Page, name = 'Rice') => page.locator('.dashboard-card').filter({ has: page.getByRole('button', { name: 'Update ' + name + ' stock', exact: true }) })
async function start(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: /^All items / }).click()
}
async function search(page: Page, name: string) { await page.getByRole('textbox', { name: 'Search inventory' }).fill(name) }
async function openItem(page: Page, name = 'Rice') {
  await search(page, name)
  await row(page, name).getByRole('button', { name: 'Update ' + name + ' stock', exact: true }).click()
  return page.getByRole('dialog')
}
async function editItem(page: Page, name = 'Rice') {
  const panel = await openItem(page, name)
  await panel.getByRole('button', { name: 'Item details', exact: true }).click()
  return page.getByRole('dialog')
}
async function mark(page: Page, name: string, level: string) {
  const panel = await openItem(page, name)
  await panel.getByRole('button', { name: name + ': mark ' + level, exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function saveItem(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Save item', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function exactRice(page: Page, amount: string, unit = 'g') {
  const panel = await openItem(page)
  await panel.getByRole('button', { name: 'Enter an exact amount', exact: true }).click()
  await panel.getByRole('combobox', { name: 'Measurement unit', exact: true }).selectOption(unit)
  await panel.getByLabel('Total quantity', { exact: true }).fill(amount)
  await panel.getByRole('button', { name: 'Save exact total' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function readPantry(page: Page): Promise<Pantry> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('grocery-shelf-v1', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const get = db.transaction('pantry', 'readonly').objectStore('pantry').get('household')
      get.onsuccess = () => { db.close(); resolve(get.result) }
      get.onerror = () => { db.close(); reject(get.error) }
    }
  }))
}
async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  return page.getByRole('dialog')
}
async function managePlaces(page: Page) {
  const settings = await openSettings(page)
  await settings.getByRole('button', { name: 'Manage places', exact: true }).click()
  return page.getByRole('dialog')
}
async function closeDialog(page: Page) { await page.getByRole('dialog').getByRole('button', { name: 'Close dialog', exact: true }).click() }
async function adjustment(page: Page, kind: string, amount: string) {
  const panel = await openItem(page)
  await panel.locator('summary').filter({ hasText: 'Precise adjustments' }).click()
  await panel.getByRole('button', { name: kind, exact: true }).click()
  const action = page.getByRole('dialog')
  await action.getByLabel(kind === 'Add stock' ? 'Amount added' : kind === 'Use stock' ? 'Amount used' : 'New total').fill(amount)
  await action.getByRole('button', { name: 'Update quantity' }).click()
  return action
}
async function dismissToast(page: Page) {
  const button = page.getByRole('button', { name: 'Dismiss message' })
  if (await button.isVisible()) await button.click()
}

test('latest reading wins; shared panel history and metadata keep their meaning', async ({ page }) => {
  await start(page)
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(121)
  await expect(page.locator('.dashboard-card').getByRole('button', { name: /mark Low/ })).toHaveCount(0)
  await mark(page, 'Rice', 'Low')
  await expect(row(page).locator('.current-reading strong')).toHaveText('Low')
  const first = (await readPantry(page)).items.find(item => item.name === 'Rice')!
  expect(first.stockScore).toBe(25); expect(first.quantity).toBeNull()
  await exactRice(page, '600')
  await expect(row(page).locator('.current-reading')).toHaveText('600 gExact · In stock')
  await mark(page, 'Rice', 'Medium')
  await expect(row(page).locator('.current-reading strong')).toHaveText('Medium')
  await expect(row(page)).not.toContainText('600 g')
  let panel = await openItem(page)
  await panel.locator('summary').filter({ hasText: 'Precise adjustments' }).click()
  await expect(panel.locator('.history-list')).toContainText('600 g')
  await expect(panel.locator('.history-list')).toContainText('Quick check')
  await panel.getByRole('button', { name: 'Item details' }).click()
  panel = page.getByRole('dialog')
  await expect(panel).not.toContainText('Usual full amount')
  const before = await readPantry(page)
  await panel.getByLabel('Notes').fill('In a glass jar')
  await saveItem(page)
  const after = await readPantry(page)
  expect(after.observations).toEqual(before.observations)
  expect(after.items.find(item => item.name === 'Rice')?.updatedAt).toBe(before.items.find(item => item.name === 'Rice')?.updatedAt)
  expect(after.placements).toEqual(before.placements)
  await exactRice(page, '400')
  await page.reload(); await page.getByRole('button', { name: /^All items / }).click(); await search(page, 'Rice')
  await expect(row(page).locator('.current-reading')).toHaveText('400 gExact · In stock')
  const pantry = await readPantry(page), item = pantry.items.find(item => item.name === 'Rice')!
  expect(pantry.observations.filter(event => event.itemId === item.id).map(event => event.quantity)).toEqual([null, 600, null, 400])
})

test('exact adjustments, low limit and zero; rough checks do not invent quantities', async ({ page }) => {
  await start(page); await exactRice(page, '600')
  const editor = await editItem(page)
  await editor.getByText('Optional low-stock limit', { exact: true }).click()
  await editor.getByLabel('Low-stock amount').fill('450')
  await saveItem(page)
  await adjustment(page, 'Add stock', '100')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row(page).locator('.current-reading strong')).toHaveText('700 g')
  await adjustment(page, 'Use stock', '250')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row(page).locator('.current-reading')).toContainText('Exact · Running low')
  const action = await adjustment(page, 'Use stock', '451')
  await expect(action.getByRole('alert')).toContainText('Usage cannot exceed')
  expect((await readPantry(page)).items.find(item => item.name === 'Rice')?.quantity).toBe(450)
  await closeDialog(page)
  await adjustment(page, 'Correct total', '0')
  await expect(row(page).locator('.current-reading')).toContainText('Exact · Empty')
  await mark(page, 'Rice', 'High')
  await expect(row(page).locator('.current-reading')).toContainText('In stock')
  const panel = await openItem(page)
  await panel.locator('summary').filter({ hasText: 'Precise adjustments' }).click()
  await panel.getByRole('button', { name: 'Add stock', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Use Correct total')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Update quantity' })).toBeDisabled()
})

test('automatic buying list, counts and both views agree without classifying unchecked items', async ({ page }) => {
  await start(page)
  const seed = await readPantry(page)
  const produce = seed.items.filter(item => item.category === 'Fruits & Vegetables').slice(0, 2).map(item => item.name).sort()
  await mark(page, produce[1], 'Empty'); await mark(page, produce[0], 'Low')
  await exactRice(page, '200')
  const editor = await editItem(page)
  await editor.getByText('Optional low-stock limit', { exact: true }).click()
  await editor.getByLabel('Low-stock amount').fill('250')
  await saveItem(page)
  await search(page, '')
  await expect(page.getByRole('button', { name: 'To buy soon: 3', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Not checked: 118', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^To buy soon 3$/ }).click()
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(3)
  expect(await page.locator('.dashboard-list .card-name').allTextContents()).toEqual([produce[1], ...[produce[0], 'Rice'].sort((a,b) => a.localeCompare(b))])
  await row(page).getByRole('button', { name: 'Find Rice in cupboard', exact: true }).click()
  const item = seed.items.find(item => item.name === 'Rice')!
  const object = page.locator('.cupboard-object[data-item-id="' + item.id + '"]')
  await expect(object).toBeFocused()
  await expect(object).toContainText('200 g')
  await object.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rice: mark Full' }).click()
  await expect(object.locator('.current-reading strong')).toHaveText('Full')
  await page.getByRole('button', { name: 'Inventory', exact: true }).click()
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'To buy soon: 2', exact: true })).toBeVisible()
  expect((await readPantry(page)).placements).toEqual(seed.placements)
})

test('creation, duplicate validation, combined filters and deletion leave other addresses stable', async ({ page }) => {
  await start(page)
  const before = await readPantry(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Item name', { exact: true }).fill('Test lentils')
  await dialog.getByLabel('Category', { exact: true }).fill('Grains & Bread')
  await dialog.getByRole('button', { name: 'Low', exact: true }).click()
  await saveItem(page)
  const added = await readPantry(page), item = added.items.find(item => item.name === 'Test lentils')!
  expect(added.placements).toHaveLength(122)
  for (const placement of before.placements) expect(added.placements).toContainEqual(placement)
  await search(page, 'Test lentils')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByLabel('Filter by category').selectOption('Grains & Bread')
  await page.getByLabel('Filter by stock status').selectOption('low')
  await page.getByLabel('Filter by location').selectOption('__untagged')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Item name', { exact: true }).fill('test LENTILS')
  await dialog.getByRole('button', { name: 'Save item', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('already exists')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await editItem(page, 'Test lentils')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete item', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete item', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(0)
  const deleted = await readPantry(page)
  expect(deleted.items.some(row => row.id === item.id)).toBe(false)
  expect(deleted.placements).toEqual(before.placements)
  expect(deleted.shelves).toEqual(added.shelves)
})

test('Find, moves and named swaps preserve stock history and dashboard filters', async ({ page }) => {
  await start(page); await exactRice(page, '600')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByLabel('Filter by category').selectOption('Grains & Bread')
  const before = await readPantry(page), rice = before.items.find(item => item.name === 'Rice')!
  const original = before.placements.find(row => row.itemId === rice.id)!
  let panel = await openItem(page)
  await panel.getByRole('button', { name: 'Move item', exact: true }).click()
  const last = before.shelves.at(-1)!
  panel = page.getByRole('dialog')
  await panel.getByRole('combobox', { name: 'Cupboard row', exact: true }).selectOption(last.id)
  await panel.getByRole('combobox', { name: 'Position', exact: true }).selectOption('8')
  await expect(panel).toContainText('Its current position becomes available')
  await panel.getByRole('button', { name: 'Move item', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row(page).getByRole('button', { name: 'Find Rice in cupboard' })).toContainText('Row 20 · Position 8')
  await row(page).getByRole('button', { name: 'Find Rice in cupboard' }).click()
  const object = page.locator('.cupboard-object[data-item-id="' + rice.id + '"]')
  await expect(object).toBeFocused(); await expect(object).toHaveClass(/found/)
  const region = page.getByRole('region', { name: /^Visual cupboard/ })
  expect(await region.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  if ((page.viewportSize()?.width ?? 1280) < 680) {
    expect(await region.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
    const bounds = await object.boundingBox(), viewport = await region.boundingBox()
    const caption = await region.locator('.shelf-caption').first().boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(viewport!.x + caption!.width)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport!.x + viewport!.width)
  }
  await object.click(); await page.getByRole('dialog').getByRole('button', { name: 'Move item', exact: true }).click()
  const firstShelf = before.shelves[0], otherPlacement = before.placements.find(row => row.shelfId === firstShelf.id && row.position === 1)!
  const other = before.items.find(item => item.id === otherPlacement.itemId)!
  panel = page.getByRole('dialog')
  await panel.getByRole('combobox', { name: 'Cupboard row', exact: true }).selectOption(firstShelf.id)
  await panel.getByRole('combobox', { name: 'Position', exact: true }).selectOption('1')
  await expect(panel).toContainText('Swap Rice with ' + other.name)
  await panel.getByRole('button', { name: 'Swap items', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const moved = await readPantry(page)
  expect(moved.items).toEqual(before.items); expect(moved.observations).toEqual(before.observations)
  expect(moved.placements.find(row => row.itemId === other.id)).toEqual({ ...otherPlacement, shelfId: last.id, position: 8 })
  expect(moved.placements.some(row => row.shelfId === original.shelfId && row.position === original.position)).toBe(false)
  await page.getByRole('button', { name: 'Inventory', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Search inventory' })).toHaveValue('Rice')
  await expect(page.getByLabel('Filter by category')).toHaveValue('Grains & Bread')
  await row(page).getByRole('button', { name: 'Find Rice in cupboard' }).click()
  await expect(object).toBeFocused()
  await expect(object.locator('xpath=ancestor::section')).toHaveAttribute('aria-label', /Row 1/)
  await page.reload()
  expect((await readPantry(page)).placements).toEqual(moved.placements)
})

test('places, photos, ancestor filtering and complete version 3 backup round trip', async ({ page, browser }) => {
  await start(page); await managePlaces(page)
  for (const name of ['Kitchen', 'Dining room']) {
    await page.getByRole('button', { name: 'Add room', exact: true }).click()
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(name)
    await page.getByRole('dialog').getByRole('button', { name: 'Save place' }).click()
    await expect(page.getByRole('dialog', { name: 'Manage places', exact: true })).toBeVisible()
  }
  await page.locator('.room-section').filter({ has: page.getByRole('heading', { name: 'Kitchen', exact: true }) }).getByRole('button', { name: 'Add storage space' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Cupboard 3')
  await page.getByRole('dialog').getByLabel('Choose photo').setInputFiles(photo)
  await page.getByRole('dialog').getByRole('button', { name: 'Save place' }).click()
  await expect(page.getByRole('dialog', { name: 'Manage places', exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Kitchen / Cupboard 3' })).toBeVisible()
  expect(await page.getByRole('img', { name: 'Kitchen / Cupboard 3' }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600)
  await page.getByRole('button', { name: 'Add shelf / section' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Shelf 2')
  await page.getByRole('dialog').getByRole('button', { name: 'Save place' }).click()
  await expect(page.getByRole('dialog', { name: 'Manage places', exact: true })).toBeVisible()
  await closeDialog(page); await exactRice(page, '1', 'kg')
  const editor = await editItem(page)
  await editor.getByLabel('Kitchen / Cupboard 3 / Shelf 2', { exact: true }).check()
  await editor.getByLabel('Dining room', { exact: true }).check()
  await saveItem(page)
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByLabel('Filter by location').selectOption({ label: 'Kitchen' })
  await page.getByLabel('Filter by category').selectOption('Grains & Bread')
  await page.getByLabel('Filter by stock status').selectOption('in')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(1)
  await expect(row(page).locator('.current-reading strong')).toHaveText('1 kg')
  await managePlaces(page)
  await page.getByRole('button', { name: 'Edit Kitchen / Cupboard 3', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete place' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete place' }).click()
  await expect(page.getByRole('alert')).toContainText('child')
  await page.getByRole('button', { name: 'Back to Settings', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup', exact: true }).click()
  const data = await readFile((await (await downloadPromise).path())!, 'utf8')
  const backup = JSON.parse(data)
  expect(backup.version).toBe(3); expect(backup.photos).toHaveLength(1)
  expect(backup.photos[0].dataUrl).toMatch(/^data:image\/jpeg;base64,/)
  expect(backup.pantry.observations.length).toBeGreaterThan(0); expect(backup.pantry.placements).toHaveLength(121)
  const original = await readPantry(page), context = await browser.newContext()
  try {
    const destination = await context.newPage()
    await destination.goto(page.url())
    await openSettings(destination)
    await destination.getByLabel('Choose pantry backup').setInputFiles({ name: 'pantry.json', mimeType: 'application/json', buffer: Buffer.from(data) })
    await destination.getByRole('dialog').getByRole('button', { name: 'Restore backup', exact: true }).click()
    await expect(destination.getByRole('dialog')).toHaveCount(0)
    expect(await readPantry(destination)).toEqual(original)
    await managePlaces(destination)
    await expect(destination.getByRole('img', { name: 'Kitchen / Cupboard 3' })).toBeVisible()
    await destination.reload(); await managePlaces(destination)
    await expect(destination.getByRole('img', { name: 'Kitchen / Cupboard 3' })).toBeVisible()
  } finally { await context.close() }
})

test('failed quick and move saves and invalid imports leave both views and stored state intact', async ({ page }) => {
  await start(page); await exactRice(page, '600')
  const before = await readPantry(page)
  const failNextSave = () => page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...args: Parameters<typeof original>) {
      if (args[1] === 'readwrite') { IDBDatabase.prototype.transaction = original; throw new DOMException('Simulated storage failure', 'QuotaExceededError') }
      return original.apply(this, args)
    }
  })
  let panel = await openItem(page)
  await failNextSave()
  await panel.getByRole('button', { name: 'Rice: mark Low' }).click()
  await expect(panel.getByRole('alert')).toContainText('Simulated storage failure')
  await expect(row(page).locator('.current-reading strong')).toHaveText('600 g')
  expect(await readPantry(page)).toEqual(before)
  await panel.getByRole('button', { name: 'Move item', exact: true }).click()
  panel = page.getByRole('dialog')
  await panel.getByRole('combobox', { name: 'Cupboard row', exact: true }).selectOption(before.shelves[0].id)
  await panel.getByRole('combobox', { name: 'Position', exact: true }).selectOption('1')
  await failNextSave()
  await panel.getByRole('button', { name: 'Swap items', exact: true }).click()
  await expect(panel.getByRole('alert')).toContainText('Simulated storage failure')
  expect(await readPantry(page)).toEqual(before)
  await closeDialog(page); await openSettings(page)
  await page.getByLabel('Choose pantry backup').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"grocery-shelf","version":999}') })
  await expect(page.getByRole('alert')).toContainText('supported')
  expect(await readPantry(page)).toEqual(before)
})

test('legacy estimate remains labelled and a quick update replaces it with a plain level', async ({ page }) => {
  await start(page)
  const seed = await readPantry(page), rice = seed.items.find(item => item.name === 'Rice')!
  const legacy = { format: 'grocery-shelf', version: 1, exportedAt: new Date().toISOString(),
    pantry: { ...seed, version: 1, items: [{ ...rice, mode: 'level', level: 'medium', stockScore: 50, quantity: 500, unit: 'g', fullAmount: 1000 }] }, photos: [] }
  await openSettings(page)
  await page.getByLabel('Choose pantry backup').setInputFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) })
  await page.getByRole('dialog').getByRole('button', { name: 'Restore backup', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: /^All items / }).click()
  await search(page, 'Rice')
  await expect(row(page).locator('.current-reading')).toHaveText('500 gEstimated · In stock')
  await mark(page, 'Rice', 'High')
  await expect(row(page).locator('.current-reading strong')).toHaveText('High')
  await expect(row(page)).not.toContainText('750')
  await page.reload(); await page.getByRole('button', { name: /^All items / }).click(); await search(page, 'Rice')
  await expect(row(page).locator('.current-reading strong')).toHaveText('High')
})

test('all themes fit desktop and 390/320 phones; cupboard pans and dialogs support keyboard focus', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  test.skip(testInfo.project.name !== 'desktop', 'This check covers all viewport sizes itself.')
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await start(page)
  await mark(page, 'Rice', 'Low')
  const seed = await readPantry(page), placements = seed.placements
  await search(page, '')
  for (const [theme, label] of [['obsidian', 'Obsidian'], ['vellum', 'Vellum'], ['analogLight', 'Analog Light'], ['analogDark', 'Analog Dark']]) {
    await openSettings(page)
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await closeDialog(page); await dismissToast(page)
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 844 })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: 'qa/visual-tiles-' + theme + '-' + width + '.png' })
      const panel = await openItem(page)
      await expect(panel.getByRole('button', { name: 'Close dialog' })).toBeFocused()
      expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
      await page.screenshot({ path: 'qa/visual-quick-' + theme + '-' + width + '.png' })
      await page.keyboard.press('Shift+Tab')
      await expect(panel.locator('summary')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(row(page).getByRole('button', { name: 'Update Rice stock', exact: true })).toBeFocused()
      await row(page).getByRole('button', { name: 'Find Rice in cupboard' }).click()
      const object = page.locator('.cupboard-object[data-item-id="' + seed.items.find(item => item.name === 'Rice')!.id + '"]')
      await expect(object).toBeFocused()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      const scroller = page.getByRole('region', { name: /^Visual cupboard/ })
      if (width < 680) expect(await scroller.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true)
      await scroller.evaluate(element => { element.scrollTop = 0; element.scrollLeft = 0 })
      await page.screenshot({ path: 'qa/visual-cupboard-' + theme + '-' + width + '.png' })
      if (width < 680) {
        await scroller.evaluate(element => { element.scrollLeft = element.scrollWidth - element.clientWidth })
        expect(await scroller.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
        await page.screenshot({ path: 'qa/visual-cupboard-panned-' + theme + '-' + width + '.png' })
      }
      expect((await readPantry(page)).placements).toEqual(placements)
      await page.getByRole('button', { name: 'Inventory', exact: true }).click()
      await search(page, '')
    }
  }
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'analogDark')
  expect(errors).toEqual([])
})

test('buying opens by default, offers honest first checks and retains the default after reload', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^To buy soon 0$/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Check stock to build your buying list' })).toBeVisible()
  const preview = page.getByRole('region', { name: 'Items not checked yet' })
  await expect(preview.locator('.dashboard-card')).toHaveCount(8)
  await expect(preview.locator('[data-stock-status="unrecorded"]')).toHaveCount(8)
  await page.screenshot({ path: 'qa/visual-default-' + testInfo.project.name + '.png' })
  const seed = await readPantry(page)
  const id = await preview.locator('.dashboard-card').first().getAttribute('data-item-id')
  const item = seed.items.find(item => item.id === id)!
  await preview.getByRole('button', { name: 'Update ' + item.name + ' stock', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: item.name + ': mark Low', exact: true }).click()
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(1)
  await expect(page.locator('.dashboard-list .current-reading strong')).toHaveText('Low')
  await page.reload()
  await expect(page.getByRole('button', { name: /^To buy soon 1$/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(1)
  await page.getByRole('region', { name: 'Items not checked yet' }).getByRole('button', { name: 'Check all items', exact: true }).click()
  await expect(page.getByRole('button', { name: /^All items 121$/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(120)
})

test('cupboard search reveals a distant match and keeps typing focus and every address', async ({ page }) => {
  await start(page)
  const pantry = await readPantry(page)
  const target = pantry.items.find(item => item.id === pantry.placements.at(-1)!.itemId)!
  await page.getByRole('button', { name: /^Cupboard/ }).click()
  const input = page.getByRole('textbox', { name: 'Search cupboard' })
  await input.fill(target.name)
  const object = page.locator('.cupboard-object[data-item-id="' + target.id + '"]')
  await expect(object).toHaveClass(/search-match/)
  await expect(input).toBeFocused()
  const region = page.getByRole('region', { name: /^Visual cupboard/ })
  await expect.poll(() => region.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  const bounds = await object.boundingBox(), viewport = await region.boundingBox()
  expect(bounds!.y).toBeGreaterThanOrEqual(viewport!.y)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport!.y + viewport!.height)
  expect(await readPantry(page)).toEqual(pantry)
  await object.click()
  await expect(page.getByRole('dialog')).toContainText(target.name)
})


test('searching the buying list can widen to all items without retyping the query', async ({ page }) => {
  await page.goto('/')
  await search(page, 'Milk')
  await expect(page.locator('.dashboard-list > .dashboard-card')).toHaveCount(0)
  await page.getByRole('button', { name: 'Search all items', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Search inventory' })).toHaveValue('Milk')
  await expect(row(page, 'Milk')).toBeVisible()
  await expect(row(page, 'Milk').locator('.current-reading strong')).toHaveText('Not checked')
})
