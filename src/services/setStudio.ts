import type { CardData, DesignSnapshot } from '../store/useCardStore'
import { styleLibrary } from './cardStyles'

export type LibraryEntry = { name: string; title: string; info: string; preview: string; saved: number }
export type Member = {
  id: string; source: string; title: string; number: string; cycle: string
  rarity: string; colors: string; missingArt: boolean; layout: string
  settings: Partial<CardData>
}
export type Project = {
  name: string; title: string; code: string; revision: number
  cards: Member[]; previous?: Member[]
}
export function numbers(count: number, start: number, occupied: string[]) {
  const used = new Set(occupied.map(Number))
  let next = start
  if (!Number.isInteger(start) || start < 1) throw Error('Enter a whole starting number from 1 to 9999.')
  return Array.from({length:count}, () => {
    while (used.has(next)) next++
    if (next > 9999) throw Error('Not enough free collector numbers below 10000.')
    return String(next++).padStart(3,'0')
  })
}
export function materialize(original: DesignSnapshot, code: string, member: Member): DesignSnapshot {
  const fields = {...member.settings, set:code.toLowerCase(), collector_number:member.number}
  const face = original.cardData.pairedFace
  const cardData = {...original.cardData, ...fields}
  if (face) cardData.pairedFace = {...face, other:{...face.other, ...fields}}
  return {...original, cardData}
}

export function libraryDB<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>) {
  return styleLibrary(mode, action, 'pipmint-card-library')
}
export function listProjects() {
  return libraryDB<Project[]>('readonly', s => s.getAll(IDBKeyRange.bound('project-', 'project-\uffff')))
}
export async function getMember(project: Project, member: Member) {
  const row = await libraryDB<{snapshot:DesignSnapshot}>('readonly', s=>s.get(member.id))
  if (!row) throw Error('Card data unavailable. Reopen the library.')
  return materialize(row.snapshot,project.code,member)
}

// Copy full snapshots once. Later edits only update the manifest. Abort the entire
// batch on stale revisions or if a source was removed by another window.
export async function updateProject(project: Project, cards: Member[], undo = false) {
  let failure = ''
  try {
    await libraryDB('readwrite', store => {
      const read = store.get(project.name)
      read.onsuccess = () => {
        const abort = (reason: string) => { failure = reason; store.transaction.abort() }
        if (read.result?.revision !== project.revision) return abort('Set changed. Reopen Set Studio and try again.')
        const before = new Set(project.cards.map(c => c.id))
        const after = new Set(cards.map(c => c.id))
        const retained = new Set([...after, ...(undo ? [] : before)])
        for (const old of [...project.cards,...(project.previous ?? [])]) {
          if (!retained.has(old.id)) store.delete(old.id)
        }
        const next: Project = { ...project, revision: project.revision+1, cards, previous:undo ? undefined : project.cards }
        if (!undo) for (const member of cards) {
          if (before.has(member.id)) continue
          const request = store.get(member.source.replace('preview-', 'card-'))
          request.onsuccess = () => {
            if (!request.result) return abort('A source card is missing. Reopen the library.')
            const snapshot: DesignSnapshot = request.result.snapshot
            const c = snapshot.cardData
            member.rarity = c.rarity
            member.colors = [...c.colorIdentity].sort().join('') || 'Colorless'
            member.layout = c.layout.family + ' / ' + c.layout.variant
            member.missingArt = !c.artImage && !c.clonedCardImage
            store.add({name:member.id, snapshot})
          }
        }
        // Queue behind all source reads so their metadata has been populated.
        store.count().onsuccess = () => store.put(next)
      }
      return read
    })
  } catch (error) {
    throw Error(failure || (error instanceof Error ? error.message : 'Could not save this batch.'))
  }
}
