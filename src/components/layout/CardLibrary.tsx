import SetStudio from './SetStudio'
import { libraryDB as db, type LibraryEntry as Entry } from '../../services/setStudio'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pickFiles } from '../../services/desktop/pickFiles'
import { migrateDesignPayload, useCardStore, type DesignSnapshot } from '../../store/useCardStore'
import { saveDesign } from '../../utils/fileUtils'


// Keep thumbnails separate so browsing never loads full-size card artwork.
async function saveCopy(snapshot: DesignSnapshot, preview: string, title?: string) {
  const c = snapshot.cardData
  const id = crypto.randomUUID()
  const entry: Entry = {
    name: 'preview-' + id, title: title || c.name || c.filename || 'Untitled',
    info: [c.set?.toUpperCase(), c.collector_number, c.rarity, c.typeLine, c.layout?.family,
      c.layout?.variant, c.colorIdentity?.join('')].filter(Boolean).join(' · '),
    preview, saved: Date.now(),
  }
  await db('readwrite', store => {
    store.add({ name: 'card-' + id, snapshot })
    return store.add(entry)
  })
}

function thumbnail(source: HTMLCanvasElement | HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 224
  canvas.height = 314
  const ctx = canvas.getContext('2d')!
  const scale = Math.min(canvas.width / source.width, canvas.height / source.height)
  const w = source.width * scale, h = source.height * scale
  ctx.drawImage(source, (canvas.width-w)/2, (canvas.height-h)/2, w, h)
  return canvas.toDataURL('image/webp', 0.85)
}

async function importCards() {
  const files = await pickFiles({ accept: '.json', multiple: true, title: 'Import editable cards' })
  const failed: string[] = []
  for (const file of files) {
    try {
      const snapshot = migrateDesignPayload(JSON.parse(await file.text()))
      if (!snapshot?.cardData || typeof snapshot.cardData.name !== 'string' ||
          typeof snapshot.cardData.cardText !== 'string' || !snapshot.cardData.layout ||
          typeof snapshot.cardData.layout.family !== 'string' || typeof snapshot.cardData.layout.variant !== 'string') throw Error()
      const art = snapshot.cardData.clonedCardImage || snapshot.cardData.artImage || ''
      let preview = ''
      if (/^data:image\/(png|jpe?g|webp);base64,/i.test(art)) {
        const img = new Image()
        img.src = art
        try { await img.decode(); preview = thumbnail(img) } catch { /* Keep editable data. */ }
      }
      await saveCopy(snapshot, preview)
    } catch { failed.push(file.name) }
  }
  const count = files.length - failed.length
  return 'Imported ' + count + (count === 1 ? ' card.' : ' cards.') + (failed.length ? ' Skipped ' + failed.join(', ') : '')
}

const button = 'sidebar-btn-secondary rounded-lg px-3 py-2 text-xs disabled:opacity-50'
export default function CardLibrary({onLoad}: {onLoad?: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [sets, showSets] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const [query, search] = useState('')
  const [status, report] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<string>) {
    if (busy) return
    setBusy(true)
    report('')
    try {
      const message = await action()
      const rows = await db<Entry[]>('readonly', s => s.getAll(IDBKeyRange.bound('preview-', 'preview-\uffff')))
      setEntries(rows.sort((a,b) => b.saved - a.saved))
      report(message)
    } catch (e) { report(e instanceof Error ? e.message : 'Could not access the local library.') }
    finally { setBusy(false) }
  }
  async function save() {
    const state = useCardStore.getState()
    const snapshot = state.getDesignSnapshot()
    if (!state.stageExporter) throw Error('Wait for the card preview to load.')
    await saveCopy(snapshot, thumbnail(await state.stageExporter()))
    search('')
    return 'Saved a new editable copy.'
  }
  async function handle(entry: Entry, op: string) {
    const key = entry.name.replace('preview-', 'card-')
    if (op === 'Delete') {
      if (!window.confirm('Delete this library copy of “' + entry.title + '”?')) return ''
      await db('readwrite', s => { s.delete(key); return s.delete(entry.name) })
      return 'Copy removed.'
    }
    const {snapshot} = await db<{snapshot: DesignSnapshot}>('readonly', s => s.get(key))
    if (op === 'Open') {
      const state = useCardStore.getState()
      if (state.designDirty && !window.confirm('Replace the current unsaved edits with this card?')) return ''
      state.hydrateFromDesign(snapshot)
      dialog.current?.close()
      onLoad?.()
    } else if (op === 'Duplicate') {
      await saveCopy(snapshot,entry.preview,entry.title + ' (copy)')
      return 'Duplicated in library.'
    } else {
      await saveDesign(snapshot,entry.title,undefined,true)
    }
    return ''
  }

  const visible = entries.filter(e => (e.title + ' ' + e.info).toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <button type="button" className={button + ' w-full my-1'} onClick={() => {
      showSets(false)
      dialog.current?.showModal()
      void run(async () => '')
    }}>Card library</button>
    {createPortal(<dialog ref={dialog} aria-label="Card library" className="m-auto w-[min(94vw,960px)] max-h-[86vh] rounded-2xl bg-[var(--surface-inset)] p-5 text-[var(--text-primary)] shadow-xl backdrop:bg-black/50">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{sets ? "Set Studio" : "Card library · " + entries.length}</h2>
        <button type="button" className={button} disabled={busy} onClick={()=>showSets(!sets)}>{sets ? "Back to library" : "Set Studio"}</button>
        <button type="button" className={button} onClick={() => dialog.current?.close()}>Close library</button>
      </header>
      {sets ? <SetStudio entries={entries} onOpen={()=>{dialog.current?.close();onLoad?.()}}/> : <>
      <p className="my-2 text-xs">Copies stay on this device. Export JSON for backup. Imported cards show embedded artwork when available.</p>
      <fieldset disabled={busy} className="flex flex-wrap gap-2">
        <input type="search" aria-label="Search library" placeholder="Search name, set, rarity, type or frame" value={query}
          onChange={e => search(e.target.value)} className="min-w-0 flex-1 rounded-lg border bg-transparent px-3 text-sm"/>
        <button type="button" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white" onClick={() => void run(save)}>Save current copy</button>
        <button type="button" className={button} onClick={() => void run(importCards)}>Import JSON</button>
      </fieldset>
      <p role="status" className="my-3 break-words text-sm">{busy ? 'Working…' : status || (!visible.length ? 'No matching cards. Save a copy or import JSON.' : '')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map(entry => <article key={entry.name} className="min-w-0 rounded-xl border p-3">
          {entry.preview ? <img className="mx-auto h-56 rounded-lg object-contain" loading="lazy" src={entry.preview} alt={entry.title}/> :
            <div className="grid h-56 place-items-center bg-black/10 text-sm">No embedded preview</div>}
          <h3 className="mt-2 truncate font-semibold" title={entry.title}>{entry.title}</h3>
          <p className="break-words text-xs">{entry.info}</p>
          <p className="mb-2 text-xs opacity-75">{new Date(entry.saved).toLocaleString()}</p>
          <div className="flex flex-wrap gap-1">{['Open','Duplicate','JSON','Delete'].map(op =>
            <button key={op} type="button" disabled={busy} className={button} onClick={() => void run(() => handle(entry,op))}>{op}</button>)}</div>
        </article>)}
      </div>
      </>}
    </dialog>, document.body)}
  </>
}
