import { exportPack, importPack } from '../../services/stylePacks'
import { pickFile } from '../../services/desktop/pickFiles'
import { useEffect, useState } from 'react'
import { useCardStore } from '../../store/useCardStore'
import { groups, selectStyle, styleLibrary, type Group, type Style } from '../../services/cardStyles'

export default function StyleLibrary() {
  const [items, setItems] = useState<Style[]>([])
  const [name, setName] = useState('')
  const [choice, choose] = useState('')
  const [selected, select] = useState<Group[]>(groups)
  const [status, report] = useState('')
  const [busy, setBusy] = useState(false)
  const layout = useCardStore(s => s.cardData.layout)
  const active = items.find(item => item.name === choice)
  const mismatch = active && (layout.family !== active.layout.family || layout.variant !== active.layout.variant)
  const duplicate = items.some(item => item.name === name.trim())

  async function refresh() {
    const styles = await styleLibrary<Style[]>('readonly', store => store.getAll())
    setItems(styles)
  }
  useEffect(() => { void refresh().catch(() => report('Local styles unavailable. Check storage access.')) }, [])

  async function edit(remove: boolean) {
    const key = remove ? choice : name.trim()
    if (!key || busy || (remove && !window.confirm('Delete saved style “' + key + '”?'))) return
    setBusy(true)
    try {
      if (remove) {
        await styleLibrary('readwrite', store => store.delete(key))
        setRemoved(active ?? null)
      }
      else {
        const card = useCardStore.getState().cardData
        const style: Style = { name: key, layout: card.layout, values: selectStyle(card, groups) }
        await styleLibrary('readwrite', store => store.add(style))
        setName('')
      }
      await refresh()
      choose(remove ? '' : key)
      report(remove ? 'Style deleted.' : 'Style saved on this device.')
    } catch (e) {
      report(e instanceof DOMException && e.name === 'ConstraintError'
        ? 'Name already used. Choose another.' : 'Could not update styles. Check local storage.')
    } finally { setBusy(false) }
  }

  const [removed, setRemoved] = useState<Style | null>(null)

  async function manage(op: 'Rename' | 'Duplicate' | 'Replace' | 'Restore' | 'Export pack' | 'Import pack') {
    setBusy(true)
    report('')
    try {
      if (op === 'Export pack') {
        await exportPack(items)
        report('Exported all saved styles.')
        return
      }
      if (op === 'Import pack') {
        const file = await pickFile({accept: '.json', title: op})
        if (!file) return
        const imported = await importPack(file, items)
        choose(imported[0].name)
        report('Imported ' + imported.length + ' style(s). Matching names get numbered copies.')
      } else if (op === 'Restore' && removed) {
        await styleLibrary('readwrite', store => store.add(removed))
        choose(removed.name)
        setRemoved(null)
        report('Style restored.')
      } else if (active) {
        if (op === 'Replace') {
          if (!window.confirm('Replace “' + choice + '” with the current card’s style?')) return
          const card = useCardStore.getState().cardData
          await styleLibrary('readwrite', store => store.put({name: choice, layout: card.layout, values: selectStyle(card, groups)}))
          report('Style replaced.')
        } else {
          const next = name.trim()
          if (!next || duplicate) return
          await styleLibrary('readwrite', store => {
            store.add({...active, name: next})
            if (op === 'Rename') store.delete(choice)
            return store.count()
          })
          choose(next)
          setName('')
          report(op === 'Rename' ? 'Style renamed.' : 'Style duplicated.')
        }
      }
      await refresh()
    } catch (error) {
      report(error instanceof DOMException && error.name === 'ConstraintError' ? 'That name is already used.'
        : error instanceof Error ? error.message : 'Could not update the style library.')
    } finally { setBusy(false) }
  }

  function apply() {
    if (!active || !selected.length) return
    const store = useCardStore.getState()
    store.commitState()
    const patch = selectStyle(active.values, selected)
    useCardStore.setState(s => ({ cardData: { ...s.cardData, ...patch } }))
    store.commitState()
    report('Applied “' + active.name + '” to this face.')
  }

  return <details className="rounded-xl border border-current/20 p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Saved styles</summary>
    <div className="mt-3 space-y-3">
      <p className="text-xs">Save type, borders and panels here. Applying a style keeps this card’s layout, artwork and content.</p>
      <div className="flex gap-2">
        <input aria-label="Style name" className="min-w-0 flex-1 rounded-lg border bg-transparent px-2" placeholder="Style name" maxLength={64}
          value={name} onChange={e => { setName(e.target.value); report('') }} />
        <button type="button" className="sidebar-btn-secondary rounded-lg px-3 py-2 disabled:opacity-50"
          disabled={busy || !name.trim() || duplicate} onClick={() => void edit(false)}>Save style</button>
      </div>
      {duplicate && <p className="text-xs">That name is taken. Choose another.</p>}
      {items.length > 0 && <select aria-label="Saved style" className="w-full rounded-lg border bg-[var(--surface-inset)] p-2"
        value={choice} onChange={e => { choose(e.target.value); report('') }}>
        <option value="">Choose a style…</option>
        {items.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
      </select>}
      <div className="flex flex-wrap gap-2 text-xs">
        {(['Import pack', 'Export pack', 'Restore'] as const).map(op =>
          (op !== 'Restore' || removed) && <button key={op} type="button" className="sidebar-btn-secondary rounded-lg p-2 disabled:opacity-40"
            disabled={busy || (op === 'Export pack' && !items.length)} onClick={() => void manage(op)}>{op}</button>)}
      </div>
      {active && <>
        <p className="text-xs">Enter a new style name above to rename or duplicate. Replace uses this card’s settings.</p>
        <div className="flex gap-2 text-xs">
          {(['Rename','Duplicate','Replace'] as const).map(op => <button key={op} type="button"
            className="sidebar-btn-secondary rounded-lg p-2 disabled:opacity-40"
            disabled={busy || (op !== 'Replace' && (!name.trim() || duplicate))} onClick={() => void manage(op)}>{op}</button>)}
        </div>
        <p className="text-xs">From {active.layout.family} / {active.layout.variant}
          {mismatch && '. Different layout. Some settings may be hidden.'}</p>
        <fieldset className="flex flex-wrap gap-2 text-xs"><legend className="mb-1">Apply these settings</legend>
          {groups.map(g => <label key={g}><input type="checkbox" checked={selected.includes(g)}
            onChange={e => select(e.target.checked ? [...selected, g] : selected.filter(v => v !== g))}/> {g}</label>)}
        </fieldset>
        <div className="flex justify-between">
          <button className="rounded-lg bg-emerald-700 px-3 py-2 text-white disabled:opacity-50" type="button"
            disabled={busy || !selected.length} onClick={apply}>Apply style</button>
          <button type="button" disabled={busy} onClick={() => void edit(true)}>Delete style</button>
        </div>
      </>}
      <p role="status" className="break-words text-xs">{status}</p>
    </div>
  </details>
}
