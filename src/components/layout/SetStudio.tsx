import { useEffect, useState } from 'react'
import { groups, selectStyle, styleLibrary, type Group, type Style } from '../../services/cardStyles'
import { getMember, libraryDB, listProjects, numbers, updateProject, type LibraryEntry, type Member, type Project } from '../../services/setStudio'
import { useCardStore } from '../../store/useCardStore'
import { saveDesign } from '../../utils/fileUtils'

const btn = 'sidebar-btn-secondary rounded-lg px-3 py-2 text-sm disabled:opacity-40'
const primary = 'rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-40'
const field = 'rounded-lg border bg-[var(--surface-inset)] p-2 text-sm min-w-0'
function counts(items:string[]) {
  const totals = new Map<string,number>()
  for (const item of items) totals.set(item, (totals.get(item) ?? 0)+1)
  return Array.from(totals, ([label,n]) => label + ' ' + n).join(' · ')
}

export default function SetStudio({entries,onOpen}:{entries:LibraryEntry[];onOpen:()=>void}) {
  const [projects,setProjects] = useState<Project[]>([])
  const [id,choose] = useState('')
  const [title,setTitle] = useState('')
  const [code,setCode] = useState('')
  const [adding,add] = useState(false)
  const [selected,select] = useState<string[]>([])
  const [query,search] = useState('')
  const [cycle,setCycle] = useState('')
  const [start,setStart] = useState('1')
  const [renumber,setRenumber] = useState(false)
  const [styles,setStyles] = useState<Style[]>([])
  const [style,setStyle] = useState('')
  const [parts,setParts] = useState<Group[]>(groups)
  const [branding,setBranding] = useState(false)
  const [busy,working] = useState(false)
  const [message,report] = useState('')
  const project = projects.find(p=>p.name === id)
  const cards = project?.cards ?? []
  const active = styles.find(s=>s.name === style)
  function reset(key:string, picking=false) {
    choose(key); add(picking); select([]); search(''); setCycle(''); setStyle('')
    setStart('1'); setRenumber(false); setParts(groups); setBranding(false); report('')
  }
  async function task(fn:()=>Promise<void>) {
    if (busy) return
    working(true); report('')
    try { await fn() } catch (e) { report(e instanceof Error ? e.message : 'Unable to save. Check available storage.') }
    finally { working(false) }
  }
  useEffect(()=>{
    void task(async()=>{
      const all = await listProjects()
      setProjects(all)
      if(all.length) reset(all[0].name)
      setStyles(await styleLibrary<Style[]>('readonly',s=>s.getAll()))
    })
  },[])
  async function create() {
    const name = 'project-' + code
    if (!title.trim() || !/^[A-Z0-9]{2,8}$/.test(code)) throw Error('Enter a name and a code of 2–8 letters or digits.')
    if (projects.some(p=>p.name===name)) throw Error('That set code is already in use.')
    const row: Project = {name, title:title.trim(), code, revision:0, cards:[]}
    await libraryDB('readwrite',s=>s.add(row))
    setProjects(await listProjects()); reset(name,true); setCode(''); setTitle('')
  }
  async function commit(next:Member[],status:string,undo=false) {
    if (!project) return
    await updateProject(project,next,undo)
    setProjects(await listProjects()); reset(project.name); report(status)
  }
  async function apply() {
    if (!project || !selected.length) return
    const keep = cards.filter(c=>!selected.includes(c.id))
    const seq = adding || renumber ? numbers(selected.length,Number(start),keep.map(c=>c.number)) : []
    const current = useCardStore.getState().cardData
    const settings = active ? selectStyle(active.values,parts) : {}
    if (branding) Object.assign(settings, {
      setIconImage:current.setIconImage, iconScale:current.iconScale, hideExpansionSymbol:current.hideExpansionSymbol,
      watermarkPath:current.watermarkPath, customWatermarkDataUrl:current.customWatermarkDataUrl, watermarkOpacity:current.watermarkOpacity,
    })
    const updates = selected.map((key,index):Member=>{
      const original = cards.find(c=>c.id===key)
      const entry = entries.find(e=>e.name===key)
      if (!original && !entry) throw Error('Selection changed. Select the cards again.')
      const member = original ?? {id:'member-'+crypto.randomUUID(),source:key,title:entry!.title,
        colors:'',rarity:'',layout:'',missingArt:false,number:'',cycle:'',settings:{}}
      return {...member,number:seq[index] ?? member.number,cycle:cycle.trim() || member.cycle,
        settings:{...member.settings,...settings}}
    })
    const details = [active && active.name+' · '+parts.join(', '), branding && 'Replace symbols and watermarks from the editor',
      cycle.trim() && 'Cycle '+cycle.trim(), 'Both faces share settings and numbering.'].filter(Boolean)
    const preview = updates.slice(0,12).map(c=>c.number+'   '+c.title)
    if (updates.length>12) preview.push('… plus '+(updates.length-12)+' more')
    if (!window.confirm([(adding?'Add ':'Update ')+updates.length+' in '+project.code+'?',...details,'',...preview].join('\n'))) return
    await commit([...keep,...updates].sort((a,b)=>Number(a.number)-Number(b.number)), 'Saved '+updates.length+' in '+project.code+'.')
  }
  async function openCard(card:Member,exportJson:boolean) {
    if (!project) return
    const snapshot = await getMember(project,card)
    if (exportJson) return saveDesign(snapshot,project.code+'-'+card.number+'-'+card.title,undefined,true)
    const store = useCardStore.getState()
    if (store.designDirty && !window.confirm('Replace unsaved edits with this set copy?')) return
    store.hydrateFromDesign(snapshot); onOpen()
  }
  const sources = new Map(entries.map(e=>[e.name,e]))
  const rows = adding ? entries.filter(e=>!cards.some(c=>c.source===e.name)).map(e=>({key:e.name,title:e.title,info:e.info,preview:e.preview,member:null})) :
    cards.map(c=>({key:c.id,title:c.number+' · '+c.title,info:[c.cycle,c.rarity,c.colors,c.layout,c.missingArt?'Missing art':''].filter(Boolean).join(' · '),
      preview:sources.get(c.source)?.preview,member:c}))
  const visible = rows.filter(r=>(r.title+' '+r.info).toLowerCase().includes(query.trim().toLowerCase()))
  return <fieldset disabled={busy} className="min-w-0 space-y-3 py-3">
    <div className="flex flex-wrap gap-2">
      {projects.length>0 && <select className={field} aria-label="Current set" value={id} onChange={e=>reset(e.target.value)}>
        {projects.map(p=><option key={p.name} value={p.name}>{p.code} · {p.title}</option>)}</select>}
      <input className={field+' flex-1'} aria-label="Set name" placeholder="New set name" maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/>
      <input className={field+' w-24'} aria-label="Set code" placeholder="Code" maxLength={8} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/>
      <button type="button" className={btn} onClick={()=>void task(create)}>Create set</button>
    </div>
    <p role="status" className="text-sm font-semibold">{busy?'Working…':message}</p>
    {project && <>
      <section className="rounded-xl border p-3 text-sm">
        <strong>{cards.length} cards · {cards.filter(c=>c.missingArt).length} missing art · {new Set(cards.map(c=>c.cycle).filter(Boolean)).size} cycles</strong>
        <p>{counts(cards.map(c=>c.rarity))}</p><p>{counts(cards.map(c=>c.colors))}</p>
      </section>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={()=>reset(id,!adding)}>{adding?'View set':'Add from library'}</button>
        <button type="button" className={btn} disabled={!project.previous} onClick={()=>void task(()=>commit(project.previous!,'Last batch undone.',true))}>Undo last batch</button>
        <input className={field+' flex-1'} placeholder="Filter by name, cycle, rarity or color" aria-label="Filter cards" value={query} onChange={e=>{search(e.target.value);select([])}}/>
        <button type="button" className={btn} onClick={()=>select(visible.map(r=>r.key))}>Select visible</button>
        <button type="button" className={btn} onClick={()=>select([])}>Clear</button>
      </div>
      <p className="text-xs">{adding?'Select library cards in numbering order. Originals stay unchanged.':'Thumbnails show the original. Open or export JSON for the updated set copy. Editing in the studio leaves the saved copy intact.'}</p>
      {selected.length>0 && <div className="space-y-2 rounded-xl border p-3 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <strong>{selected.length} selected</strong>
          {!adding && <label><input type="checkbox" checked={renumber} onChange={e=>setRenumber(e.target.checked)}/> Renumber</label>}
          {(adding||renumber) && <label>Start at <input type="number" min="1" max="9999" className={field+' w-24'} value={start} onChange={e=>setStart(e.target.value)}/></label>}
          <input className={field} aria-label="Cycle" maxLength={64} placeholder="Cycle (optional)" value={cycle} onChange={e=>setCycle(e.target.value)}/>
          <select className={field} aria-label="Batch style" value={style} onChange={e=>setStyle(e.target.value)}>
            <option value="">Keep styles</option>{styles.map(s=><option key={s.name}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {active && groups.map(g=><label key={g}><input type="checkbox" checked={parts.includes(g)} onChange={e=>setParts(e.target.checked?[...parts,g]:parts.filter(p=>p!==g))}/> {g}</label>)}
          <label><input type="checkbox" checked={branding} onChange={e=>setBranding(e.target.checked)}/> Use editor symbol and watermark</label>
          <button type="button" className={primary} disabled={!!active&&!parts.length || !adding&&!renumber&&!active&&!branding&&!cycle.trim()} onClick={()=>void task(apply)}>Review batch</button>
          {!adding && <button type="button" className={btn} onClick={()=>{if(window.confirm('Remove selected cards from this set?')) void task(()=>commit(cards.filter(c=>!selected.includes(c.id)),'Removed from set.'))}}>Remove from set</button>}
        </div>
      </div>}
      {!visible.length && <p>{adding?'No matching library cards left. Save or import more cards in the library.':'No cards to show. Add cards from the library or clear your filter.'}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {visible.map(row=><div key={row.key} className="flex items-center gap-2 rounded-lg border p-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <input type="checkbox" checked={selected.includes(row.key)} onChange={e=>select(e.target.checked?[...selected,row.key]:selected.filter(k=>k!==row.key))}/>
            {row.preview && <img src={row.preview} alt="" loading="lazy" className="w-12 rounded"/>}
            <span className="min-w-0 break-words"><span>{row.title}</span><small className="block">{row.info}</small></span>
          </label>
          {row.member && ['Open','JSON'].map(op=><button key={op} type="button" className={btn} onClick={()=>void task(()=>openCard(row.member!,op==='JSON'))}>{op}</button>)}
        </div>)}
      </div>
    </>}
  </fieldset>
}
