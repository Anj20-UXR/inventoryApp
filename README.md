# Grocery Shelf

A React + TypeScript browser POC for one household, using the four themes and layout ideas from the supplied Daily Grimoire interface.

## Run

    cd /home/ajay/grocery
    npm install
    npm run dev

Open http://localhost:5173. A phone on the same local network can use this computer's IP address and port 5173. Each browser/device has its own pantry. Keep using the same URL: localhost, 127.0.0.1 and a LAN address have separate browser storage.

    npm test
    npm run lint
    npm run build
    npm run test:e2e
    npm run preview

Browser tests use the production build on port 5180 and isolated browser profiles. They use installed Google Chrome when available. Otherwise install a Playwright Chromium browser with npx playwright install chromium, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. Screenshots are written to qa/; failure traces go to test-results/. Browser tests never use your usual browser's saved pantry.

The production static build is in dist/. A running server or static host is required; offline installation and native builds are future work.

## Simple inventory tracking

Inventory opens with To buy soon selected by default. Search items, category, place tags or a cupboard address; category, location and stock filters remain available under Filters. All items is one tap away; a search with no buying matches can widen to all items without retyping; the first view puts buying needs first. To buy soon automatically includes Low and Empty readings, including exact totals at or below a saved low-stock limit, sorted Empty first and alphabetically within each group. Unchecked items are excluded.

Illustrated tiles use category colours, with a separate coloured stock badge and cupboard address. Click a tile for the shared quick-update panel. Empty / Low / Medium / High / Full save immediately and close only after persistence succeeds. Exact totals, item details, notes, place tags, precise adjustments and recent history are available from the same panel. New/imported items start Not checked. A separate Not checked preview below the buying list offers quick first checks; it does not classify those items as needing purchase.

Find switches to Cupboard, scrolls to the object, focuses it and highlights it. Returning to Inventory preserves its search, list mode and filters.

Rough levels store internal numeric scores: Empty = 0, Low = 25, Medium = 50, High = 75, Full = 100. The interface shows plain labels. These scores are not physical quantities or displayed percentages, and they are not converted into grams, litres or counts.

Exact entries store a quantity and separate unit: g, kg, ml, lt or individual units. Weight and volume are stored internally as grams/millilitres; exact counts use whole units.

The latest reading wins. For example, 600 g exact → Medium → 400 g exact stores all three readings in history and shows 400 g exact as the current stock. A rough update clears the current physical total; the earlier exact total remains in history.

Zero means Empty. A Low reading means Running low. Exact amounts use an optional low-stock limit, available in the exact editor; without a limit, positive quantities are In stock. No full amount or baseline setup is required.

Add stock, Use stock and Correct total are secondary optional actions. Add/Use need a recorded physical amount; level-only items must enter a total first. Additions and usage cannot make the total negative. Quantities imported from the previous POC remain labelled estimated, including after adjustments.

Name, category, notes and location edits do not create stock checks or refresh the checked time. Measurement/limit edits are recorded separately from usage.

## Visual cupboard

The virtual cupboard is separate from actual room/storage tags. Each item has one saved position on a numbered row, with eight positions per row. Reusable SVG drawings represent produce, jars, bags, bottles, cartons and boxes, with readable names and current readings. Empty and unchecked items keep their positions. Produce has distinct fruit, banana, root, bulb, leaf, pod and mushroom drawings. Cupboard search reveals an exact name match first, or the first partial match, without taking focus from the input.

The supplied 121-item catalogue initially occupies 20 rows. Initial arrangement follows the existing category order and alphabetical names within each category. It is persisted once; stock changes, searches and screen resizing do not rearrange items. The cupboard scrolls vertically and pans sideways on phones, retaining the same addresses.

Move selects a row and position. An occupied destination names the proposed swap before saving both placements atomically. Moves do not change quantities, checked times or stock history. New items use the first vacancy in their category’s rows or append a row. Deletion leaves a vacancy; category edits do not move items or renumber shelves.

The POC has one cupboard. Dragging, additional visual storage spaces and camera-based setup are deferred.

## Storage and backups

Stock is one cumulative household total per item. Several place tags do not allocate or duplicate quantities.

Settings → Manage places contains Room → Storage space → optional Shelf/Section. Add a reference photo at any level. Parent filters include descendants. Remove item tags and child places before deleting a referenced place.

Photos are resized to a maximum 1600-pixel edge and saved as JPEG bytes in IndexedDB. Inventory, places, theme and stock history are also saved in the browser; there is no account, cloud sync or server upload.

Export JSON backups in Settings to transfer or keep a copy of your pantry. Backups include the cupboard arrangement, photos, tags, theme and history. Restore validates the file and replaces the pantry after confirmation in an atomic transaction. Invalid imports and failed saves retain the previous pantry.

Pantry/backup payloads are version 3, with stable cupboard, shelf and item-placement records. Versions 1 and 2 saved data and JSON backups are supported and receive their arrangement once: exact quantities remain exact, old calculated quantities remain estimated, and IDs, photos, reference information and historical snapshots are preserved. Legacy baseline values are retained for compatibility but do not calculate new stock readings.

The catalogue seeds once from the supplied CSV: 121 distinct names after removing unnamed rows and consolidating exact duplicates. Naming variants stay separate. Imported amounts missing units, old stock labels and category conflicts remain review hints. Cost and brand are excluded.

## Future tracking ideas

Dated observations distinguish quick levels, exact readings, settings changes, restocking, usage and corrections. The POC does not calculate consumption rates, automatically reduce stock or send notifications.

Baseline/percentage conversion and consumption-rate ideas are recorded in docs/future-tracking.md for later exploration.

## Source

- src/domain.ts: quantities, levels, history, validation and migration.
- src/storage.ts: IndexedDB, photos and backup/restore.
- src/App.tsx, src/CupboardArtwork.tsx, src/visual.ts, src/styles.css, src/redesign.css and src/visual-inventory.css: both views, shared dialogs, SVG objects and four themes.
- src/data/catalogue.json: cleaned catalogue.
- reference/daily-grimoire/: original Expo source, preserved outside the browser runtime.
- reference/grocery-master.csv: original CSV.

The shared project's licence is preserved. Its Nokia font is reused; matching fonts are bundled through Fontsource with their package licences.
