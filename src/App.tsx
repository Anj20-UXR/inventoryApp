import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { Archive, ArrowDownLeft, ArrowUpRight, Camera, Check, ChevronDown, ChevronRight, CircleHelp, Download, Leaf, MapPin, Pencil, Plus, Search, Settings2, LayoutGrid, MoveRight, SlidersHorizontal, ShieldCheck, Upload, X } from 'lucide-react'
import catalogue from './data/catalogue.json'
import CupboardArtwork from './CupboardArtwork'
import { categoryAppearance, shortCategory } from './visual'
import { CATEGORIES, LEVELS, LEVEL_LABELS, THEMES, UNITS, adjustQuantity, applyExact, applyLevel, configureMeasurement, createInitialState, deleteLocation, emptyItem, formatAmount, fromBase, isWithinLocation, locationPath, placementAddress, moveItem, removeInventoryItem, replaceItem, stockStatus, toBase, uid, unitFamily, type Item, type Level, type Location, type ObservationAction, type Pantry, type Theme, type Unit } from './domain'
import { ShelfRepository, parseBackup, preparePhoto, type Backup, type PhotoRecord } from './storage'

const repository = new ShelfRepository()
let initialLoad: Promise<Pantry> | undefined
function loadPantry() {
  initialLoad ??= repository.read().then(async pantry => {
    if (pantry) return pantry
    const initial = createInitialState(catalogue)
    await repository.save(initial)
    return initial
  })
  return initialLoad
}
const THEME_NAMES: Record<Theme, string> = { obsidian: 'Obsidian', vellum: 'Vellum', analogLight: 'Analog Light', analogDark: 'Analog Dark' }
const STATUS_NAMES = { unrecorded: 'Not checked', out: 'Empty', low: 'Running low', in: 'In stock' }
const dateLabel = (at: string) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
type Commit = (update: (current: Pantry) => Pantry, additions?: PhotoRecord[], removals?: string[]) => Promise<void>

function Mark({ small = false }: { small?: boolean }) {
  return <div className={small ? 'shelf-mark small' : 'shelf-mark'} aria-hidden="true">
    <svg viewBox="0 0 84 58" fill="none"><path d="M13 43H71M18 49H66M24 43V26H36V43M44 43V19H60V43M28 23V16M52 16V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M28 17C19 15 18 10 20 7C26 8 29 11 28 17ZM29 13C35 10 36 6 34 3C30 5 28 8 29 13ZM52 12C45 10 43 6 45 3C51 4 54 7 52 12ZM53 8C60 6 62 2 60 0C55 1 52 4 53 8Z" fill="currentColor" opacity=".7" /><path d="M8 27H15M69 27H76M11 24V30M73 24V30" stroke="currentColor" /></svg>
  </div>
}
function Dialog({ title, description, onClose, children, wide = false }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = ref.current?.querySelector<HTMLElement>('button, input, select, textarea, summary, [tabindex="0"]')
    first?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current()
      if (event.key !== 'Tab') return
      const all = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]') ?? []).filter(el => el.tabIndex >= 0 && el.checkVisibility({ checkVisibilityCSS: true }))
      const start = all[0], end = all.at(-1)
      if (!start) return
      if (event.shiftKey && document.activeElement === start) { event.preventDefault(); end?.focus() }
      else if (!event.shiftKey && document.activeElement === end) { event.preventDefault(); start.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', onKey); previous?.focus() }
  }, [])
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dialog-title" className={'dialog ' + (wide ? 'wide' : '')}>
      <div className="dialog-heading"><div><span className="eyebrow">HOUSEHOLD INVENTORY</span><h2 id="dialog-title">{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
      {children}
    </div>
  </div>
}
function StockDisplay({ item }: { item: Item }) {
  const status = stockStatus(item)
  return <div className="stock-display">
    <span className={'stock-badge ' + status}><span className="status-dot" />{STATUS_NAMES[status]}</span>
    <span className="amount-label">{item.quantity !== null && item.unit
      ? <>{item.mode !== 'exact' && <span className="estimate-sign">≈ </span>}{formatAmount(item.quantity, item.unit)} <span className="precision-label">{item.mode === 'exact' ? 'exact' : 'estimated'}</span></>
      : item.level ? <>{LEVEL_LABELS[item.level]}</> : <span className="precision-label">Tap a level to start</span>}</span>
    {item.updatedAt && <time className="last-check" dateTime={item.updatedAt}>Checked {dateLabel(item.updatedAt)}</time>}
  </div>
}
function LevelPicker({ selected, onSelect, disabled, compact = false, name = '' }: { selected: Level | null; onSelect: (level: Level) => void; disabled?: boolean; compact?: boolean; name?: string }) {
  const levels: Level[] = compact ? ['low', 'medium', 'high'] : [...LEVELS]
  return <div className={'level-picker ' + (compact ? 'compact' : '')} aria-label={name ? 'Quick stock check for ' + name : 'Stock level'}>
    {levels.map(level => <button key={level} type="button" disabled={disabled} aria-pressed={selected === level}
      aria-label={name ? name + ': mark ' + LEVEL_LABELS[level] : LEVEL_LABELS[level]}
      className={'level-button level-' + level + (selected === level ? ' selected' : '')} onClick={() => onSelect(level)}>
      <span className="level-bars" aria-hidden="true">{[1, 2, 3].map((bar) => <i key={bar} className={(level === 'full' || level === 'high' || level === 'medium' && bar < 3 || level === 'low' && bar === 1) ? 'lit' : ''} />)}</span>
      {compact && level === 'medium' ? 'Med' : LEVEL_LABELS[level]}
    </button>)}
  </div>
}
function Photo({ id, alt, onOpen }: { id: string | null; alt: string; onOpen?: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let active = true, objectUrl: string | undefined
    setUrl(null)
    if (id) repository.photo(id).then(blob => {
      if (blob && active) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) }
    }).catch(() => undefined)
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [id])
  return id && url ? <button className="place-photo" onClick={onOpen} aria-label={'View photo of ' + alt}><img src={url} alt={alt} /></button>
    : <div className="photo-placeholder"><Archive size={28} strokeWidth={1} /><span>{id ? 'Photo unavailable' : 'A place for everything'}</span></div>
}
function ItemEditor({ item, pantry, saving, onClose, onSave, onDelete, onAdjust }: { item: Item; pantry: Pantry; saving: boolean; onClose: () => void; onSave: (item: Item, action?: ObservationAction) => Promise<void>; onDelete: () => void; onAdjust: (kind: 'restock' | 'use' | 'correction') => void }) {
  const [name, setName] = useState(item.name)
  const [category, setCategory] = useState(item.category)
  const [unit, setUnit] = useState<Unit | ''>(item.unit ?? '')
  const [low, setLow] = useState(item.lowAmount !== null && item.unit ? String(fromBase(item.lowAmount, item.unit)) : '')
  const [level, setLevel] = useState<Level | null>(item.mode === 'level' ? item.level : null)
  const [entryMode, setEntryMode] = useState<'level' | 'exact'>(item.mode === 'exact' ? 'exact' : 'level')
  const [exact, setExact] = useState(item.quantity !== null && item.unit ? String(fromBase(item.quantity, item.unit)) : '')
  const [stockDirty, setStockDirty] = useState(false)
  const [places, setPlaces] = useState(item.locationIds)
  const [notes, setNotes] = useState(item.notes)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const existing = pantry.items.some(row => row.id === item.id)
  const categories = [...new Set([...CATEGORIES, ...pantry.items.map(row => row.category)])]
  const history = pantry.observations.filter(row => row.itemId === item.id).slice(-5).reverse()
  const chooseUnit = (next: Unit | '') => {
    if (unit && next && unitFamily(unit) === unitFamily(next)) {
      const convert = (value: string) => value.trim() ? String(fromBase(toBase(Number(value), unit), next)) : ''
      try { setLow(convert(low)); setExact(convert(exact)) } catch { setError('Check the numbers before changing units.'); return }
    } else if (unit !== next && unit) { setLow(''); setExact('') }
    setUnit(next)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) { setError('Give this item a name.'); return }
    if (pantry.items.some(row => row.id !== item.id && row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())) { setError('An item with this name already exists. Edit that item instead.'); return }
    setBusy(true)
    try {
      let next = { ...item, name: name.trim(), category: category.trim() || 'Uncategorised', locationIds: places, notes: notes.trim() }
      if (stockDirty && entryMode === 'level') {
        if (!level) throw new Error('Choose a stock level.')
        next = applyLevel(next, level)
      }
      if (stockDirty && entryMode === 'exact') {
        if (!unit) throw new Error('Choose a unit for the exact quantity.')
        if (!exact.trim()) throw new Error('Enter a total quantity, including zero for empty stock.')
        next = applyExact(next, Number(exact), unit)
      }
      next = configureMeasurement(next, unit || null, low.trim() ? toBase(Number(low), unit as Unit) : null)
      const measurementChanged = next.lowAmount !== item.lowAmount || next.unit !== item.unit
      await onSave(next, stockDirty ? entryMode : measurementChanged ? 'calibration' : undefined)
      onClose()
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }
  return <Dialog title={existing ? item.name : 'Add to your shelf'} description="A quick impression is enough. Exact amounts are always optional." onClose={onClose} wide>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label>Item name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Basmati rice" required /></label>
        <label>Category<input list="category-options" value={category} onChange={e => setCategory(e.target.value)} /><datalist id="category-options">{categories.map(value => <option value={value} key={value} />)}</datalist></label>
      </div>
      {item.imported?.categoryAlternatives.length ? <div className="notice">The import also listed this under {item.imported.categoryAlternatives.join(', ')}. Choose the category that suits your pantry.</div> : null}
      <div className="form-section">
        <div className="section-label-row"><h3>How much is left?</h3><div className="segmented"><button type="button" aria-pressed={entryMode === 'level'} onClick={() => setEntryMode('level')}>Quick level</button><button type="button" aria-pressed={entryMode === 'exact'} onClick={() => { setEntryMode('exact'); if (item.mode !== 'exact') setStockDirty(true) }}>Exact amount</button></div></div>
        {entryMode === 'level' ? <><LevelPicker selected={level} onSelect={value => { setLevel(value); setStockDirty(true) }} /><p className="field-help">Low, Medium and High are quick checks—not a daily measuring task. Empty and Full are available too.</p></>
          : <div className="form-grid exact-fields">
            <label>Total household quantity<input type="number" min="0" step={unit === 'unit' ? '1' : 'any'} value={exact} onChange={e => { setExact(e.target.value); setStockDirty(true) }} placeholder="e.g. 600" /><span className="field-help">Include stock in every room.</span></label>
            <label>Measurement unit<select value={unit} onChange={e => chooseUnit(e.target.value as Unit | '')}><option value="">Choose a unit</option>{UNITS.map(value => <option key={value} value={value}>{value === 'unit' ? 'Individual units' : value === 'lt' ? 'lt · litres' : value === 'ml' ? 'ml · millilitres' : value === 'kg' ? 'kg · kilograms' : 'g · grams'}</option>)}</select></label>
          </div>}
      </div>
      {entryMode === 'exact' && <details className="detail-section stock-settings"><summary>Optional low-stock limit</summary>
        <label>Low-stock amount <span className="optional">optional</span><input disabled={!unit} type="number" min="0" step={unit === 'unit' ? '1' : 'any'} value={low} onChange={e => setLow(e.target.value)} placeholder={unit ? 'Amount in ' + unit : 'Choose a unit first'} /><span className="field-help">At or below this amount, an exact total shows Running low. Leave blank to use stock levels for quick checks.</span></label>
      </details>}
      {item.mode === 'estimate' && <div className="notice">Your previous quantity is an estimate. Choose a quick level or enter an exact total to update it.</div>}
      {item.imported?.legacyQuantity && <div className="import-hint"><span>Imported quantity: <b>{item.imported.legacyQuantity}</b>. Its measurement unit was missing.</span><button type="button" className="text-button" onClick={() => { setExact(item.imported!.legacyQuantity!); setEntryMode('exact'); setStockDirty(true) }}>Use this amount <ArrowUpRight size={13} /></button></div>}
      {item.imported?.legacyStock && <p className="field-help">Previous stock label: {item.imported.legacyStock}. Check the current level before relying on it.</p>}
      <div className="form-section">
        <h3>Where is it kept?</h3><p className="field-help">Tag every relevant place. We track one combined stock total.</p>
        {pantry.locations.length ? <div className="place-checks">{[...pantry.locations].sort((a,b) => locationPath(a.id, pantry.locations).localeCompare(locationPath(b.id, pantry.locations))).map(place => <label className="check-label" key={place.id}><input type="checkbox" checked={places.includes(place.id)} onChange={e => setPlaces(previous => e.target.checked ? [...previous, place.id] : previous.filter(id => id !== place.id))} /><span>{locationPath(place.id, pantry.locations)}</span></label>)}</div>
          : <p className="empty-inline">Add rooms and storage spaces under Settings → Manage places, then tag them here.</p>}
      </div>
      <label>Notes <span className="optional">optional</span><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Container, variety, or anything useful to remember…" /></label>
      {existing && <details className="detail-section"><summary>Precise adjustments & recent checks</summary>
        <div className="adjustment-buttons"><button type="button" className="secondary-button" onClick={() => onAdjust('restock')}><ArrowUpRight size={16} />Add stock</button><button type="button" className="secondary-button" onClick={() => onAdjust('use')}><ArrowDownLeft size={16} />Use stock</button><button type="button" className="secondary-button" onClick={() => onAdjust('correction')}><Pencil size={16} />Correct total</button></div>
        <p className="field-help">These are optional. A quick level check is the main way to update your shelf.</p>
        {history.length ? <ul className="history-list">{history.map(check => <li key={check.id}><span>{check.action === 'calibration' ? 'Measurement settings' : check.action === 'restock' ? 'Stock added' : check.action === 'use' ? 'Usage recorded' : check.action === 'correction' ? 'Total corrected' : check.mode === 'exact' ? 'Exact total' : 'Quick check'} <b>{check.quantity !== null && check.unit ? (check.mode === 'exact' ? '' : '≈ ') + formatAmount(check.quantity, check.unit) : check.level ? LEVEL_LABELS[check.level] : '—'}</b></span><time dateTime={check.at}>{dateLabel(check.at)}</time></li>)}</ul> : <p className="empty-inline">Your first check will start the history.</p>}
      </details>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-footer">{existing ? <button type="button" className="danger-text" disabled={saving || busy} onClick={onDelete}>Delete item</button> : <span />}<div><button type="button" className="secondary-button" onClick={onClose} disabled={saving || busy}>Cancel</button><button className="primary-button" disabled={saving || busy}><Check size={16} />{busy ? 'Saving…' : 'Save item'}</button></div></div>
    </form>
  </Dialog>
}
function AdjustmentDialog({ item, kind, onClose, onSave }: { item: Item; kind: 'restock' | 'use' | 'correction'; onClose: () => void; onSave: (item: Item, action: ObservationAction, delta: number | null) => Promise<void> }) {
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState<Unit>(item.unit ?? 'kg')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const title = kind === 'restock' ? 'Add stock' : kind === 'use' ? 'Use stock' : 'Correct total'
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!amount.trim()) { setError('Enter an amount.'); return }
    setBusy(true); setError('')
    try {
      const next = kind === 'correction' ? applyExact(item, Number(amount), unit) : adjustQuantity(item, Number(amount), kind)
      const delta = kind === 'correction' ? null : toBase(Number(amount), unit) * (kind === 'use' ? -1 : 1)
      await onSave(next, kind, delta); onClose()
    } catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }
  return <Dialog title={title + ' · ' + item.name} onClose={onClose}><form onSubmit={save}><StockDisplay item={item} />
    {kind !== 'correction' && item.quantity === null && <div className="notice">There is no quantity to adjust yet. Use Correct total to enter the amount currently on hand.</div>}
    <div className="form-grid"><label>{kind === 'correction' ? 'New total' : kind === 'restock' ? 'Amount added' : 'Amount used'}<input type="number" step={unit === 'unit' ? '1' : 'any'} min="0" value={amount} onChange={e => setAmount(e.target.value)} /></label><label>Measurement unit<select value={unit} disabled={kind !== 'correction'} onChange={e => setUnit(e.target.value as Unit)}>{UNITS.map(value => <option key={value} value={value}>{value === 'unit' ? 'Individual units' : value}</option>)}</select></label></div>
    {item.mode !== 'exact' && kind !== 'correction' && <p className="field-help">Your starting quantity is an estimate. It stays estimated after this adjustment.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-footer"><span /><div><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy || kind !== 'correction' && item.quantity === null}>{busy ? 'Saving…' : 'Update quantity'}</button></div></div>
  </form></Dialog>
}
function LocationEditor({ place, pantry, onClose, onSave, onDelete }: { place: Location; pantry: Pantry; onClose: () => void; onSave: (place: Location, file: File | null, removePhoto: boolean) => Promise<void>; onDelete: () => void }) {
  const [name, setName] = useState(place.name)
  const [parent, setParent] = useState(place.parentId ?? '')
  const [notes, setNotes] = useState(place.notes)
  const [file, setFile] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (!file) { setPreview(null); return }; const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url) }, [file])
  const parents = pantry.locations.filter(row => row.kind === (place.kind === 'space' ? 'room' : 'space'))
  const existing = pantry.locations.some(row => row.id === place.id)
  const noun = place.kind === 'room' ? 'room' : place.kind === 'space' ? 'storage space' : 'shelf or section'
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (!name.trim()) { setError('Give this place a name.'); return }
    if (place.kind !== 'room' && !parent) { setError('Choose the parent place.'); return }
    if (pantry.locations.some(row => row.id !== place.id && row.parentId === (parent || null) && row.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())) { setError('A place with this name already exists here.'); return }
    setBusy(true)
    try { await onSave({ ...place, name: name.trim(), parentId: parent || null, notes: notes.trim() }, file, removePhoto); onClose() }
    catch (err) { setError(errorMessage(err)) }
    finally { setBusy(false) }
  }
  return <Dialog title={(existing ? 'Edit ' : 'Add a ') + noun} description="Give it a name you will recognise. A photo is a handy reminder." onClose={onClose}><form onSubmit={submit}>
    <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder={place.kind === 'room' ? 'e.g. Dining room' : place.kind === 'space' ? 'e.g. Cupboard 3' : 'e.g. Shelf 2'} required /></label>
    {place.kind !== 'room' && <label>{place.kind === 'space' ? 'Room' : 'Storage space'}<select value={parent} onChange={e => setParent(e.target.value)} required><option value="">Choose a place</option>{parents.map(row => <option value={row.id} key={row.id}>{locationPath(row.id, pantry.locations)}</option>)}</select></label>}
    <div className="photo-upload">{preview ? <img src={preview} alt="New storage photo preview" /> : place.photoId && !removePhoto ? <Photo id={place.photoId} alt={place.name} /> : <div className="upload-empty"><Camera size={28} strokeWidth={1} /><span>Add a reference photo</span><small>Room, cupboard, fridge, shelf—whatever helps.</small></div>}
      <label className="upload-button"><Upload size={16} />{file || place.photoId && !removePhoto ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" onChange={e => { setFile(e.target.files?.[0] ?? null); setRemovePhoto(false) }} /></label>
      {(file || place.photoId && !removePhoto) && <button type="button" className="text-button remove-photo" onClick={() => { setFile(null); setRemovePhoto(true) }}>Remove photo</button>}
    </div>
    <label>Notes <span className="optional">optional</span><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="How to find it, or what belongs here…" /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="dialog-footer">{existing ? <button type="button" className="danger-text" disabled={busy} onClick={onDelete}>Delete place</button> : <span />}<div><button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancel</button><button className="primary-button" disabled={busy}><Check size={16} />{busy ? 'Saving…' : 'Save place'}</button></div></div>
  </form></Dialog>
}

function Reading({ item, id, compact = false }: { item: Item; id?: string; compact?: boolean }) {
  const status = stockStatus(item)
  return <span id={id} className={'current-reading ' + status + (item.mode === 'level' && item.level ? ' reading-' + item.level : '')}>
    <strong>{item.quantity !== null && item.unit ? formatAmount(item.quantity, item.unit) : item.level ? LEVEL_LABELS[item.level] : 'Not checked'}</strong>
    {(!compact || item.mode !== 'unknown') && <small>{item.mode === 'exact' ? 'Exact · ' + STATUS_NAMES[status] : item.mode === 'estimate' ? 'Estimated · ' + STATUS_NAMES[status] : item.mode === 'unknown' ? 'Awaiting a first check' : STATUS_NAMES[status]}</small>}
  </span>
}
function QuickStockPanel({ item, pantry, onClose, onLevel, onExact, onEdit, onMove, onAdjust }: {
  item: Item; pantry: Pantry; onClose: () => void; onLevel: (level: Level) => Promise<void>;
  onExact: (amount: number, unit: Unit) => Promise<void>; onEdit: () => void; onMove: () => void;
  onAdjust: (kind: 'restock' | 'use' | 'correction') => void
}) {
  const [exactOpen, setExactOpen] = useState(false)
  const [amount, setAmount] = useState(item.quantity !== null && item.unit ? String(fromBase(item.quantity, item.unit)) : '')
  const [unit, setUnit] = useState<Unit>(item.unit ?? 'kg')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const save = async (operation: () => Promise<void>) => {
    setBusy(true); setError('')
    try { await operation(); onClose() } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const selectUnit = (next: Unit) => {
    try { setAmount(amount.trim() && unitFamily(unit) === unitFamily(next) ? String(fromBase(toBase(Number(amount), unit), next)) : '') }
    catch { setError('Check the amount before changing units.'); return }
    setUnit(next)
  }
  const history = pantry.observations.filter(row => row.itemId === item.id).slice(-5).reverse()
  return <Dialog title={item.name} description={item.category + ' · ' + placementAddress(pantry, item.id)} onClose={() => { if (!busy) onClose() }}>
    <div className="quick-current"><span>Current reading</span><Reading item={item} /></div>
    <p className="quick-instruction">How much is left?</p>
    <LevelPicker name={item.name} selected={item.mode === 'level' ? item.level : null} disabled={busy} onSelect={level => void save(() => onLevel(level))} />
    <p className="field-help">Tap a level to save. You can be more precise whenever it helps.</p>
    <button className="exact-toggle text-button" disabled={busy} aria-expanded={exactOpen} onClick={() => setExactOpen(!exactOpen)}>{exactOpen ? 'Hide exact entry' : 'Enter an exact amount'}<ChevronDown size={14} /></button>
    {exactOpen && <form className="quick-exact" onSubmit={event => { event.preventDefault(); if (!amount.trim()) { setError('Enter an amount, including zero for empty stock.'); return } void save(() => onExact(Number(amount), unit)) }}>
      <div className="form-grid"><label>Total quantity<input type="number" min="0" step={unit === 'unit' ? '1' : 'any'} value={amount} disabled={busy} onChange={e => setAmount(e.target.value)} /></label>
        <label>Measurement unit<select value={unit} disabled={busy} onChange={e => selectUnit(e.target.value as Unit)}>{UNITS.map(value => <option key={value} value={value}>{value === 'unit' ? 'Individual units' : value}</option>)}</select></label></div>
      {item.lowAmount !== null && item.unit && unitFamily(item.unit) === unitFamily(unit) && <p className="field-help">Low-stock limit: {formatAmount(item.lowAmount, unit)}. Change it in item details.</p>}
      <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save exact total'}</button>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="panel-tools"><button className="secondary-button" disabled={busy} onClick={onEdit}><Pencil size={14} />Item details</button><button className="secondary-button" disabled={busy} onClick={onMove}><MoveRight size={14} />Move item</button></div>
    <details className="detail-section"><summary>Precise adjustments & recent checks</summary>
      <div className="adjustment-buttons">{(['restock', 'use', 'correction'] as const).map(kind => <button className="secondary-button" key={kind} disabled={busy} onClick={() => onAdjust(kind)}>{kind === 'restock' ? 'Add stock' : kind === 'use' ? 'Use stock' : 'Correct total'}</button>)}</div>
      {history.length ? <ul className="history-list">{history.map(check => <li key={check.id}><span>{check.action === 'calibration' ? 'Measurement settings' : check.action === 'restock' ? 'Stock added' : check.action === 'use' ? 'Usage recorded' : check.action === 'correction' ? 'Total corrected' : check.mode === 'exact' ? 'Exact total' : 'Quick check'}<b>{check.quantity !== null && check.unit ? (check.mode === 'exact' ? '' : '≈ ') + formatAmount(check.quantity, check.unit) : check.level ? LEVEL_LABELS[check.level] : '—'}</b></span><time dateTime={check.at}>{dateLabel(check.at)}</time></li>)}</ul> : <p className="field-help">Your first check will start the history.</p>}
    </details>
  </Dialog>
}
function MovePanel({ item, pantry, onClose, onSave }: { item: Item; pantry: Pantry; onClose: () => void; onSave: (shelfId: string, position: number) => Promise<void> }) {
  const source = pantry.placements.find(row => row.itemId === item.id)!
  const [shelfId, setShelfId] = useState(source.shelfId), [position, setPosition] = useState(source.position)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const occupant = pantry.items.find(row => row.id === pantry.placements.find(place => place.shelfId === shelfId && place.position === position)?.itemId)
  const same = source.shelfId === shelfId && source.position === position
  const rowNumber = pantry.shelves.find(row => row.id === shelfId)?.rowNumber
  return <Dialog title={'Move ' + item.name} description={'Currently at ' + placementAddress(pantry, item.id)} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={async event => { event.preventDefault(); setBusy(true); setError(''); try { await onSave(shelfId, position); onClose() } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) } }}>
      <div className="form-grid"><label>Cupboard row<select value={shelfId} disabled={busy} onChange={e => setShelfId(e.target.value)}>{[...pantry.shelves].sort((a,b) => a.rowNumber - b.rowNumber).map(row => <option key={row.id} value={row.id}>Row {row.rowNumber} · {row.category}</option>)}</select></label>
        <label>Position<select value={position} disabled={busy} onChange={e => setPosition(Number(e.target.value))}>{Array.from({ length: 8 }, (_, index) => {
          const number = index + 1, present = pantry.items.find(row => row.id === pantry.placements.find(place => place.shelfId === shelfId && place.position === number)?.itemId)
          return <option key={number} value={number}>{number} · {present?.name ?? 'Available'}</option>
        })}</select></label></div>
      <div className="move-preview" aria-live="polite">{same ? <p>Choose a different position.</p> : occupant
        ? <p><b>Swap {item.name} with {occupant.name}.</b> {item.name} moves to Row {rowNumber} · Position {position}. {occupant.name} moves to {placementAddress(pantry, item.id)}.</p>
        : <p>{item.name} moves to Row {rowNumber} · Position {position}. Its current position becomes available.</p>}</div>
      <p className="field-help">This changes the cupboard arrangement. Your stock and history stay the same.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-footer"><span /><div><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy || same}>{busy ? 'Saving…' : occupant ? 'Swap items' : 'Move item'}</button></div></div>
    </form>
  </Dialog>
}
function InventoryTile({ item, pantry, onOpen, onFind }: { item: Item; pantry: Pantry; onOpen: (id: string) => void; onFind: (id: string) => void }) {
  return <article className="dashboard-card visual-item category-colour" style={categoryAppearance(item.category)} data-item-id={item.id} data-stock-status={stockStatus(item)}>
    <button className="stock-trigger" aria-describedby={'reading-' + item.id} aria-label={'Update ' + item.name + ' stock'} onClick={() => onOpen(item.id)}>
      <CupboardArtwork item={item} />
      <span className="card-description"><span className="card-name">{item.name}</span><span className="card-category" title={item.category}>{shortCategory(item.category)}</span></span>
      <Reading item={item} id={'reading-' + item.id} compact />
    </button>
    <button className="find-control" aria-label={'Find ' + item.name + ' in cupboard'} onClick={() => onFind(item.id)}><MapPin size={13} /><span>{placementAddress(pantry, item.id)}</span><span className="find-label">Find<ArrowUpRight size={13} /></span></button>
  </article>
}
function revealCupboardObject(container: HTMLDivElement | null, object: HTMLButtonElement | undefined, focus = false) {
  if (!object || !container) return
  const bounds = object.getBoundingClientRect(), viewport = container.getBoundingClientRect()
  const captionWidth = container.querySelector<HTMLElement>('.shelf-caption')?.offsetWidth ?? 0
  container.scrollTo({
    top: container.scrollTop + bounds.top - viewport.top - (container.clientHeight - bounds.height) / 2,
    left: container.scrollLeft + bounds.left - viewport.left - captionWidth - (container.clientWidth - captionWidth - bounds.width) / 2,
    behavior: 'instant',
  })
  if (focus) object.focus({ preventScroll: true })
}
function VisualCupboard({ pantry, target, onOpen }: { pantry: Pantry; target: { itemId: string; request: number } | null; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const objects = useRef(new Map<string, HTMLButtonElement>())
  const rows = useRef(new Map<string, HTMLElement>())
  const matches = pantry.items.filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const firstMatchId = matches.find(item => item.name.toLocaleLowerCase() === query.trim().toLocaleLowerCase())?.id ?? matches[0]?.id
  useEffect(() => {
    if (!target) return
    const frame = requestAnimationFrame(() => revealCupboardObject(scroller.current, objects.current.get(target.itemId), true))
    return () => cancelAnimationFrame(frame)
  }, [target, pantry.placements])
  useEffect(() => {
    if (!query.trim() || !firstMatchId) return
    const frame = requestAnimationFrame(() => revealCupboardObject(scroller.current, objects.current.get(firstMatchId)))
    return () => cancelAnimationFrame(frame)
  }, [query, firstMatchId, pantry.placements])
  return <>
    <div className="cupboard-toolbar"><div className="search-box"><Search size={17} /><input aria-label="Search cupboard" placeholder="Find an item in the cupboard…" value={query} onChange={e => setQuery(e.target.value)} />{query && <button className="icon-button" aria-label="Clear cupboard search" onClick={() => setQuery('')}><X size={15} /></button>}</div>
      <label className="row-jump">Jump to row<select aria-label="Jump to cupboard row" defaultValue="" onChange={e => { const row = rows.current.get(e.target.value), container = scroller.current
        if (row && container) container.scrollTo({ top: container.scrollTop + row.getBoundingClientRect().top - container.getBoundingClientRect().top, behavior: 'instant' })
        e.target.value = '' }}><option value="">Choose a row</option>{pantry.shelves.map(row => <option key={row.id} value={row.id}>Row {row.rowNumber} · {row.category}</option>)}</select></label></div>
    <p className="cupboard-hint">{query ? matches.length + ' matching items. Positions stay fixed.' : 'Tap an object to update it. Use Move to arrange your shelves.'}<span>On small screens, pan sideways to explore all eight positions.</span></p>
    <div ref={scroller} className="cupboard-scroller" role="region" aria-label="Visual cupboard, scroll sideways for all eight positions" tabIndex={0}>
      <div className="cupboard-canvas"><div className="cupboard-crown"><span>❧</span><p>{pantry.cupboards[0].name}</p><span>❧</span></div>
        {[...pantry.shelves].sort((a,b) => a.rowNumber - b.rowNumber).map(shelf => <section className="cupboard-shelf category-colour" style={categoryAppearance(shelf.category)} key={shelf.id} ref={node => { if (node) rows.current.set(shelf.id, node); else rows.current.delete(shelf.id) }} aria-label={'Row ' + shelf.rowNumber + ' · ' + shelf.category}>
          <div className="shelf-caption"><span>ROW</span><strong>{String(shelf.rowNumber).padStart(2, '0')}</strong><p title={shelf.category}>{shortCategory(shelf.category)}</p></div>
          <div className="shelf-slots">{Array.from({ length: 8 }, (_, index) => {
            const position = index + 1, placement = pantry.placements.find(row => row.shelfId === shelf.id && row.position === position)
            const item = pantry.items.find(row => row.id === placement?.itemId)
            const match = !query.trim() || matches.some(row => row.id === item?.id)
            return <div className="cupboard-slot" key={position} data-position={position}>
              {item ? <button ref={node => { if (node) objects.current.set(item.id, node); else objects.current.delete(item.id) }} style={categoryAppearance(item.category)} className={'cupboard-object category-colour' + (query.trim() && match ? ' search-match' : '') + (!match ? ' dimmed' : '') + (target?.itemId === item.id ? ' found' : '')} data-item-id={item.id} aria-describedby={'reading-' + item.id} aria-label={'Update ' + item.name + ' stock, ' + placementAddress(pantry, item.id)} onClick={() => onOpen(item.id)}>
                <span className="position-number">{position}</span><CupboardArtwork item={item} /><span className={'object-name' + (item.name.split(/\s+/).some(word => word.length >= 10) ? ' long-name' : '')}>{item.name}</span><Reading item={item} id={'reading-' + item.id} compact />
              </button> : <div className="vacant-position"><span className="position-number">{position}</span><span>Available</span></div>}
            </div>
          })}</div>
        </section>)}
        {!pantry.shelves.length && <div className="empty-state"><h3>Your cupboard is ready</h3><p>Add an item to create your first shelf.</p></div>}
      </div>
    </div>
  </>
}

export default function App() {
  const [pantry, setPantry] = useState<Pantry>()
  const [loadError, setLoadError] = useState('')
  const stateRef = useRef<Pantry | undefined>(undefined)
  const queue = useRef(Promise.resolve())
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState<'dashboard' | 'cupboard'>('dashboard')
  const [utility, setUtility] = useState<'settings' | 'places' | null>(null)
  const [listMode, setListMode] = useState<'all' | 'buy'>('buy')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [quickId, setQuickId] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [findTarget, setFindTarget] = useState<{ itemId: string; request: number } | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [status, setStatus] = useState('')
  const [itemEditor, setItemEditor] = useState<Item | null>(null)
  const [placeEditor, setPlaceEditor] = useState<Location | null>(null)
  const [adjustment, setAdjustment] = useState<{ item: Item; kind: 'restock' | 'use' | 'correction' } | null>(null)
  const [photoViewer, setPhotoViewer] = useState<Location | null>(null)
  const [confirmation, setConfirmation] = useState<{ title: string; text: string; action: () => Promise<void>; label: string } | null>(null)
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const backupInput = useRef<HTMLInputElement>(null)
  const [backupBusy, setBackupBusy] = useState(false)
  useEffect(() => {
    let active = true
    loadPantry().then(state => { if (active) { stateRef.current = state; setPantry(state) } }).catch(error => { if (active) setLoadError(errorMessage(error)) })
    return () => { active = false }
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [view])
  useEffect(() => { document.documentElement.dataset.theme = pantry?.theme ?? 'obsidian' }, [pantry?.theme])
  const message = (text: string, error = false) => { clearTimeout(toastTimer.current); setToast({ text, error }); toastTimer.current = setTimeout(() => setToast(null), error ? 9000 : 3200) }
  const enqueue = (operation: (current: Pantry) => Promise<Pantry>): Promise<void> => {
    const task = queue.current.then(async () => {
      if (!stateRef.current) throw new Error('The pantry is still loading.')
      setSaving(true)
      try { const next = await operation(stateRef.current); stateRef.current = next; setPantry(next) }
      finally { setSaving(false) }
    })
    queue.current = task.catch(() => undefined)
    return task
  }
  const commit: Commit = (update, additions = [], removals = []) => enqueue(async current => {
    const next = update(current); await repository.save(next, additions, removals); return next
  })
  const quickCheck = async (id: string, level: Level) => {
    await commit(current => { const item = current.items.find(row => row.id === id); if (!item) throw new Error('This item is no longer on your shelf.'); return replaceItem(current, applyLevel(item, level), 'level') })
    message('Stock checked · ' + LEVEL_LABELS[level])
  }
  const quickExact = async (id: string, amount: number, unit: Unit) => {
    await commit(current => { const item = current.items.find(row => row.id === id); if (!item) throw new Error('This item is no longer on your shelf.'); return replaceItem(current, applyExact(item, amount, unit), 'exact') })
    message('Exact total saved')
  }
  const saveItem = async (item: Item, action?: ObservationAction) => { await commit(current => replaceItem(current, item, action)); message(item.name + ' saved') }
  const savePlace = async (place: Location, file: File | null, removePhoto: boolean) => {
    const oldId = place.photoId
    const additions: PhotoRecord[] = []
    if (file) { const data = await preparePhoto(file); place = { ...place, photoId: uid() }; additions.push({ id: place.photoId!, data }) }
    else if (removePhoto) place = { ...place, photoId: null }
    await enqueue(async current => {
      const next = { ...current, locations: current.locations.some(row => row.id === place.id) ? current.locations.map(row => row.id === place.id ? place : row) : [...current.locations, place] }
      const removals = oldId && oldId !== place.photoId && !next.locations.some(row => row.photoId === oldId) ? [oldId] : []
      await repository.save(next, additions, removals); return next
    })
    message(place.name + ' saved')
  }
  const addPlace = (kind: Location['kind'], parentId: string | null) => { setUtility(null); setPlaceEditor({ id: uid(), name: '', kind, parentId, photoId: null, notes: '' }) }
  const removeItem = (item: Item) => {
    setItemEditor(null)
    setConfirmation({ title: 'Remove ' + item.name + '?', text: 'This removes the item and its stock-check history from this browser. Its cupboard position becomes available.', label: 'Delete item', action: async () => {
      await commit(current => removeInventoryItem(current, item.id)); message('Item removed')
    } })
  }
  const removePlace = (place: Location) => {
    setPlaceEditor(null)
    setConfirmation({ title: 'Remove ' + place.name + '?', text: 'Places with tagged items or child places must be cleared first.', label: 'Delete place', action: async () => {
      await enqueue(async current => {
        const next = deleteLocation(current, place.id)
        await repository.save(next, [], place.photoId && !next.locations.some(row => row.photoId === place.photoId) ? [place.photoId] : [])
        return next
      }); message('Place removed')
    } })
  }
  const exportBackup = async () => {
    setBackupBusy(true)
    try {
      await queue.current
      const backup = await repository.export()
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a'); link.href = url; link.download = 'grocery-shelf-' + new Date().toISOString().slice(0, 10) + '.json'; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000); message('Backup exported, including storage photos')
    } catch (error) { message(errorMessage(error), true) }
    finally { setBackupBusy(false) }
  }
  const readBackup = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('Choose a backup smaller than 100 MB.')
      const backup: Backup = parseBackup(JSON.parse(await file.text()))
      setUtility(null)
      setConfirmation({ title: 'Restore this pantry?', text: 'Replace this browser’s current pantry with ' + backup.pantry.items.length + ' items, ' + backup.pantry.locations.length + ' places and ' + backup.photos.length + ' photos from the backup. Export your current pantry first if you want to keep it.', label: 'Restore backup', action: async () => {
        await enqueue(() => repository.restore(backup)); setLocation(''); setCategory(''); setStatus(''); setSearch(''); setListMode('buy'); setView('dashboard'); setFindTarget(null); message('Pantry restored, including storage photos')
      } })
    } catch (error) { message(errorMessage(error), true) }
    finally { if (backupInput.current) backupInput.current.value = '' }
  }
  if (!pantry) return <main className="loading-screen"><Mark /><h1>The Grocery Shelf</h1>{loadError ? <><p role="alert">{loadError}</p><p>Your saved data has not been replaced.</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></> : <p>Opening your pantry…</p>}</main>
  const stats = pantry.items.reduce((result, item) => { result[stockStatus(item)]++; return result }, { unrecorded: 0, out: 0, low: 0, in: 0 })
  const categories = [...new Set(pantry.items.map(item => item.category))].sort((a,b) => {
    const ai = CATEGORIES.indexOf(a), bi = CATEGORIES.indexOf(b)
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.localeCompare(b)
  })
  const places = [...pantry.locations].sort((a,b) => locationPath(a.id, pantry.locations).localeCompare(locationPath(b.id, pantry.locations)))
  const query = search.trim().toLocaleLowerCase()
  const filtered = pantry.items.filter(item => (!query || [item.name, item.category, item.notes, placementAddress(pantry, item.id), ...item.locationIds.map(id => locationPath(id, pantry.locations))].some(value => value.toLocaleLowerCase().includes(query)))
    && (!category || category === item.category) && (!status || stockStatus(item) === status)
    && (listMode === 'all' || ['out', 'low'].includes(stockStatus(item)))
    && (!location || (location === '__untagged' ? item.locationIds.length === 0 : item.locationIds.some(id => isWithinLocation(id, location, pantry.locations)))))
    .sort((a,b) => (listMode === 'buy' ? (stockStatus(a) === 'out' ? 0 : 1) - (stockStatus(b) === 'out' ? 0 : 1) : 0) || a.name.localeCompare(b.name, 'en'))
  const filtersActive = Boolean(query || category || status || location)
  const rooms = pantry.locations.filter(place => place.kind === 'room')
  const clearFilters = () => { setSearch(''); setCategory(''); setLocation(''); setStatus('') }
  const taggedCount = (id: string) => pantry.items.filter(item => item.locationIds.some(place => isWithinLocation(place, id, pantry.locations))).length
  const changeTheme = async (theme: Theme) => { try { await commit(current => ({ ...current, theme })) } catch (error) { message(errorMessage(error), true) } }
  const quickItem = pantry.items.find(item => item.id === quickId)
  const movingItem = pantry.items.find(item => item.id === movingId)
  const openPlace = (place: Location) => { setUtility(null); setPlaceEditor(place) }
  const openPhoto = (place: Location) => { setUtility(null); setPhotoViewer(place) }
  const findItem = (id: string) => { setFindTarget(previous => ({ itemId: id, request: (previous?.request ?? 0) + 1 })); setView('cupboard') }
  return <div className="app-shell redesigned-shell">
    <header className="compact-header"><div className="brand"><Mark small /><div><h1>The Grocery Shelf</h1><span>YOUR HOUSEHOLD, IN ORDER</span></div></div><div className="header-actions"><span className="saved-state"><span className={'save-dot ' + (saving ? 'saving' : '')} />{saving ? 'Saving…' : 'Saved locally'}</span><button className="icon-button" aria-label="Settings" onClick={() => setUtility('settings')}><Settings2 size={19} /></button></div></header>
    <nav className="view-tabs" aria-label="Main navigation">
      <button aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => setView('dashboard')}><LayoutGrid size={17} />Inventory</button>
      <button aria-current={view === 'cupboard' ? 'page' : undefined} onClick={() => setView('cupboard')}><Archive size={17} />Cupboard<span>{pantry.shelves.length} rows</span></button>
      <button className="primary-button nav-add" onClick={() => setItemEditor(emptyItem())}><Plus size={16} />Add item</button>
    </nav>
    <main className="redesign-main">
      <h2 className="visually-hidden">{view === 'dashboard' ? 'Inventory' : 'Your cupboard'}</h2>
      {view === 'dashboard' ? <>
        <div className="compact-counts" aria-label="Inventory summary">
          <button className="count-in" onClick={() => { setListMode('all'); setStatus('in') }} aria-label={'In stock: ' + stats.in}><span className="status-dot" /><strong>{stats.in}</strong><span>In stock</span></button>
          <button className="count-buy" onClick={() => { setListMode('buy'); setStatus('') }} aria-label={'To buy soon: ' + (stats.low + stats.out)}><span className="status-dot" /><strong>{stats.low + stats.out}</strong><span>Buy soon</span></button>
          <button className="count-unchecked" onClick={() => { setListMode('all'); setStatus('unrecorded') }} aria-label={'Not checked: ' + stats.unrecorded}><span className="status-dot" /><strong>{stats.unrecorded}</strong><span>Not checked</span></button>
        </div>
        <section className="dashboard-controls" aria-label="Inventory filters">
          <div className="dashboard-search"><div className="search-box"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search items, places or row numbers…" aria-label="Search inventory" />{search && <button className="icon-button" aria-label="Clear search" onClick={() => setSearch('')}><X size={16} /></button>}</div><button className={'filter-toggle secondary-button' + (category || location || status ? ' active' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={15} />Filters{(category || location || status) && <span className="filter-dot" />}</button></div>
          {filtersOpen && <div className="filter-row"><label><span>Category</span><select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label><label><span>Place</span><select aria-label="Filter by location" value={location} onChange={e => setLocation(e.target.value)}><option value="">Everywhere</option><option value="__untagged">Not tagged yet</option>{places.map(place => <option key={place.id} value={place.id}>{locationPath(place.id, pantry.locations)}</option>)}</select></label><label><span>Stock</span><select aria-label="Filter by stock status" value={status} onChange={e => setStatus(e.target.value)}><option value="">All stock levels</option>{Object.entries(STATUS_NAMES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></div>}
        </section>
        <div className="list-toolbar"><div className="list-modes" aria-label="Inventory list mode"><button aria-pressed={listMode === 'all'} onClick={() => setListMode('all')}>All items <span>{pantry.items.length}</span></button><button aria-pressed={listMode === 'buy'} onClick={() => { setListMode('buy'); setStatus('') }}>To buy soon <span>{stats.low + stats.out}</span></button></div><span className="results-count">{filtered.length} shown</span>{filtersActive && <button className="text-button" onClick={clearFilters}>Clear filters<X size={13} /></button>}</div>
        <div className="dashboard-list">{filtered.map(item => <InventoryTile key={item.id} item={item} pantry={pantry} onOpen={setQuickId} onFind={findItem} />)}</div>
        {!filtered.length && <section className="inventory-empty">
          <div className="empty-message"><Archive size={30} strokeWidth={1.2} /><div>
            <h3>{!pantry.items.length ? 'Add your first item' : listMode === 'buy' && !filtersActive ? stats.unrecorded > 0 ? 'Check stock to build your buying list' : 'Nothing to buy soon' : 'No items match this view'}</h3>
            <p>{!pantry.items.length ? 'Give your everyday groceries a place on the shelf.' : listMode === 'buy' && !filtersActive ? stats.unrecorded > 0 ? stats.unrecorded + ' items haven’t been checked yet. Nothing is marked Low or Empty.' : 'Your checked items are above their low-stock levels.' : listMode === 'buy' && query ? 'This search is showing items to buy soon. Search all items to include stocked and unchecked groceries.' : 'Try another search, clear the filters or browse all items.'}</p>
          </div><button className="primary-button" onClick={() => { if (!pantry.items.length) setItemEditor(emptyItem()); else { if (listMode === 'buy' && query) { setCategory(''); setLocation(''); setStatus('') } else clearFilters(); setListMode('all') } }}>{!pantry.items.length ? 'Add item' : stats.unrecorded > 0 && listMode === 'buy' && !filtersActive ? 'Check all items' : listMode === 'buy' && query ? 'Search all items' : 'Show all items'}</button></div>
        </section>}
        {listMode === 'buy' && !filtersActive && stats.unrecorded > 0 && <section className="unchecked-preview" aria-label="Items not checked yet"><div className="starter-heading"><h3>Not checked <span>{stats.unrecorded}</span></h3>{filtered.length ? <button className="text-button" onClick={() => { setListMode('all'); setStatus('unrecorded') }}>Check all items<ChevronRight size={14} /></button> : <span>Tap an item to start</span>}</div><div className="starter-grid">{categories.map(value => pantry.items.filter(item => item.category === value && item.mode === 'unknown').sort((a,b) => a.name.localeCompare(b.name))[0]).filter((item): item is Item => Boolean(item)).slice(0, 8).map(item => <InventoryTile key={item.id} item={item} pantry={pantry} onOpen={setQuickId} onFind={findItem} />)}</div></section>}
      </> : <VisualCupboard pantry={pantry} target={findTarget} onOpen={setQuickId} />}
    </main>
    <footer className="quiet-footer"><span>ONE HOUSEHOLD TOTAL · A LITTLE ORDER, EVERY DAY</span><span>{pantry.items.length} items</span></footer>

    {utility === 'settings' && <Dialog key="settings" title="Settings" onClose={() => setUtility(null)} wide>
      <section className="settings-card"><div className="settings-heading"><MapPin size={20} /><div><h3>Manage places</h3><p>Keep room and storage tags, and reference photos, alongside your virtual cupboard.</p></div></div><button className="secondary-button" onClick={() => setUtility('places')}>Manage places<ChevronRight size={15} /></button></section>
        <section className="settings-card"><div className="settings-heading"><Settings2 size={20} /><div><h3>Choose your atmosphere</h3><p>The four themes from your original interface.</p></div></div><div className="theme-options">{THEMES.map(theme => <button key={theme} className={'theme-option ' + theme + (pantry.theme === theme ? ' active' : '')} aria-label={THEME_NAMES[theme]} aria-pressed={pantry.theme === theme} disabled={saving} onClick={() => void changeTheme(theme)}><div className="theme-preview" aria-hidden="true"><span>❧</span><i /><i /><i /></div><span>{THEME_NAMES[theme]}{pantry.theme === theme && <Check size={14} />}</span></button>)}</div></section>
        <section className="settings-card"><div className="settings-heading"><ShieldCheck size={21} /><div><h3>Your pantry, on this browser</h3><p>Inventory and photos are saved on this device. There is no account or cloud sync.</p></div></div><div className="backup-summary"><span><b>{pantry.items.length}</b> items</span><span><b>{pantry.locations.length}</b> places</span><span><b>{pantry.locations.filter(place => place.photoId).length}</b> photos</span><span><b>{pantry.observations.length}</b> stock observations</span></div><p className="field-help">Export a backup before clearing browser data or moving devices. Restore includes your cupboard arrangement, photos, locations and stock history.</p><div className="backup-actions"><button className="primary-button" disabled={backupBusy || saving} onClick={() => void exportBackup()}><Download size={16} />{backupBusy ? 'Preparing backup…' : 'Export backup'}</button><button className="secondary-button" disabled={backupBusy || saving} onClick={() => backupInput.current?.click()}><Upload size={16} />Restore backup</button><input ref={backupInput} type="file" tabIndex={-1} accept=".json,application/json" className="visually-hidden" aria-label="Choose pantry backup" onChange={e => void readBackup(e.target.files?.[0])} /></div></section>
        <section className="settings-card approach-card"><span className="eyebrow">A CALMER WAY TO KEEP TRACK</span><h3>Check in, rather than count every day.</h3><p>Use Low, Medium or High for a quick impression. Empty and Full are available too. Enter a quantity and unit whenever you want an exact reading.</p><p>Your latest update is the current reading, and earlier checks stay in history. Quick levels do not turn into physical quantities.</p><div className="future-note"><Leaf size={18} /><p><b>Room to grow.</b> Dated checks, stock additions and usage are retained separately. They can help explore consumption rates and reminders later. This POC does not predict usage or send notifications.</p></div></section>

    </Dialog>}
    {utility === 'places' && <Dialog key="places" title="Manage places" description="Real storage tags and reference photos. These are separate from cupboard positions." onClose={() => setUtility(null)} wide>
      <button className="text-button" onClick={() => setUtility('settings')}>Back to Settings</button>

        <div className="page-heading"><div><span className="eyebrow">A PLACE FOR EVERYTHING</span><h2>Remember where it lives</h2><p>Room → storage space → shelf or section.</p></div><button className="primary-button" onClick={() => addPlace('room', null)}><Plus size={17} />Add room</button></div>
        {!rooms.length && <div className="empty-state storage-empty"><div className="storage-illustration"><Archive size={68} strokeWidth={.8} /><span>❧</span></div><span className="eyebrow">START WITH A ROOM</span><h3>Make a little map of home</h3><p>Kitchen containers, the dining-room cupboard, a fridge shelf—name the places you use and add a photo to jog your memory.</p><div className="example-path"><span>Dining room</span><ChevronRight size={13} /><span>Cupboard 3</span><ChevronRight size={13} /><span>Shelf 2</span></div><button className="primary-button" onClick={() => addPlace('room', null)}><Plus size={16} />Add your first room</button></div>}
        <div className="rooms-list">{rooms.map(room => <section className="room-section" key={room.id}>
          <div className="room-heading"><div><span className="eyebrow">{taggedCount(room.id)} ITEMS TAGGED</span><h3><MapPin size={19} />{room.name}</h3>{room.notes && <p>{room.notes}</p>}</div><div><button className="icon-button" onClick={() => openPlace(room)} aria-label={'Edit ' + room.name}><Pencil size={16} /></button><button className="secondary-button" onClick={() => addPlace('space', room.id)}><Plus size={15} />Add storage space</button></div></div>
          {room.photoId && <div className="room-photo"><Photo id={room.photoId} alt={room.name} onOpen={() => openPhoto(room)} /></div>}
          <div className="spaces-grid">{pantry.locations.filter(place => place.parentId === room.id).map(space => <article className="space-card" key={space.id}>
            <Photo id={space.photoId} alt={locationPath(space.id, pantry.locations)} onOpen={() => openPhoto(space)} />
            <div className="space-content"><div className="space-title-row"><h4>{space.name}</h4><button className="icon-button" aria-label={'Edit ' + locationPath(space.id, pantry.locations)} onClick={() => openPlace(space)}><Pencil size={15} /></button></div>{space.notes && <p className="space-notes">{space.notes}</p>}
              <button className="text-button tagged-items" onClick={() => { clearFilters(); setLocation(space.id); setView('dashboard'); setListMode('all'); setFiltersOpen(true); setUtility(null) }}>{taggedCount(space.id)} items here <ArrowUpRight size={13} /></button>
              <div className="shelf-tags">{pantry.locations.filter(section => section.parentId === space.id).map(section => <div className="shelf-tag" key={section.id}><button onClick={() => openPlace(section)}><Archive size={12} />{section.name}</button>{section.photoId && <button className="icon-button" aria-label={'View photo of ' + section.name} onClick={() => openPhoto(section)}><Camera size={13} /></button>}</div>)}</div>
              <button className="add-section" onClick={() => addPlace('section', space.id)}><Plus size={13} />Add shelf / section</button>
            </div>
          </article>)}</div>
          {!pantry.locations.some(place => place.parentId === room.id) && <div className="room-empty"><p>Add cupboards, containers, a fridge or any storage space in this room.</p><button className="text-button" onClick={() => addPlace('space', room.id)}><Plus size={14} />Add a storage space</button></div>}
        </section>)}</div>
        {rooms.length > 0 && <div className="bottom-note"><CircleHelp size={15} /><p>Use item settings to tag several places. Stock stays a combined household total, wherever it is stored.</p></div>}

    </Dialog>}

    {quickItem && <QuickStockPanel key={quickItem.id} item={quickItem} pantry={pantry} onClose={() => setQuickId(null)} onLevel={level => quickCheck(quickItem.id, level)} onExact={(amount, unit) => quickExact(quickItem.id, amount, unit)}
      onEdit={() => { setQuickId(null); setItemEditor(quickItem) }} onMove={() => { setQuickId(null); setMovingId(quickItem.id) }} onAdjust={kind => { setQuickId(null); setAdjustment({ item: quickItem, kind }) }} />}
    {movingItem && <MovePanel key={movingItem.id} item={movingItem} pantry={pantry} onClose={() => setMovingId(null)} onSave={async (shelfId, position) => { await commit(current => moveItem(current, movingItem.id, shelfId, position)); message(movingItem.name + ' moved') }} />}
    {toast && <div className={'toast ' + (toast.error ? 'error' : '')} role={toast.error ? 'alert' : 'status'}>{toast.error ? <CircleHelp size={17} /> : <Check size={17} />}<span>{toast.text}</span><button className="icon-button" aria-label="Dismiss message" onClick={() => setToast(null)}><X size={15} /></button></div>}
    {itemEditor && <ItemEditor item={itemEditor} pantry={pantry} saving={saving} onClose={() => setItemEditor(null)} onSave={saveItem} onDelete={() => removeItem(itemEditor)} onAdjust={kind => { setAdjustment({ item: itemEditor, kind }); setItemEditor(null) }} />}
    {adjustment && <AdjustmentDialog item={adjustment.item} kind={adjustment.kind} onClose={() => setAdjustment(null)} onSave={async (item, action, delta) => { await commit(current => replaceItem(current, item, action, delta)); message(item.name + ' updated') }} />}
    {placeEditor && <LocationEditor place={placeEditor} pantry={pantry} onClose={() => { setPlaceEditor(null); setUtility('places') }} onSave={savePlace} onDelete={() => removePlace(placeEditor)} />}
    {photoViewer && <Dialog title={locationPath(photoViewer.id, pantry.locations)} onClose={() => { setPhotoViewer(null); setUtility('places') }} wide><div className="photo-viewer"><Photo id={photoViewer.photoId} alt={locationPath(photoViewer.id, pantry.locations)} /></div>{photoViewer.notes && <p>{photoViewer.notes}</p>}</Dialog>}
    {confirmation && <Dialog title={confirmation.title} onClose={() => { if (saving) return; setConfirmation(null); if (confirmation.label === 'Delete place') setUtility('places') }}><p className="confirm-description">{confirmation.text}</p><div className="dialog-footer"><span /><div><button className="secondary-button" disabled={saving} onClick={() => { setConfirmation(null); if (confirmation.label === 'Delete place') setUtility('places') }}>Cancel</button><button className="primary-button" disabled={saving} onClick={async () => { try { await confirmation.action(); setConfirmation(null); if (confirmation.label === 'Delete place') setUtility('places') } catch (error) { message(errorMessage(error), true); setConfirmation(null); if (confirmation.label === 'Delete place') setUtility('places') } }}>{saving ? 'Saving…' : confirmation.label}</button></div></div></Dialog>}
  </div>
}
