import { useCardStore } from '../../store/useCardStore'
import type { PairedCardKind } from '../../authority/pairedFaceRenderAuthority'

const formats: { id: PairedCardKind; label: string }[] = [
  { id: 'transform', label: 'Transform' },
  { id: 'modal', label: 'Modal double-faced' },
  { id: 'split', label: 'Split' },
  { id: 'aftermath', label: 'Aftermath' },
]

export default function CardFaceControls() {
  const kind = useCardStore((state) => state.cardData.pairedFace?.kind)
  const side = useCardStore((state) => state.cardData.pairedFace?.side)
  const choose = useCardStore((state) => state.setPairedFaceKind)
  const editOther = useCardStore((state) => state.editOtherFace)
  const combined = kind === 'split' || kind === 'aftermath'
  return (
    <fieldset className="space-y-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2">
      <legend className="px-1 text-sm font-semibold">Card face format</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!kind}
          className="studio-empty-cta aria-pressed:ring-2 aria-pressed:ring-[var(--accent)]"
          onClick={() => choose(null)}>Single face</button>
        {formats.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={id === kind}
            className="studio-empty-cta aria-pressed:ring-2 aria-pressed:ring-[var(--accent)]"
            onClick={() => choose(id)}>{label}</button>
        ))}
      </div>
      {kind && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs" role="status">
            {combined ? (side === 'front' ? 'First half' : 'Second half') : (side === 'front' ? 'Front face' : 'Reverse face')}
          </span>
          <button type="button" className="studio-empty-cta" onClick={editOther}>
            {combined ? (side === 'front' ? 'Edit second half' : 'Edit first half') : (side === 'front' ? 'Edit reverse face' : 'Edit front face')}
          </button>
        </div>
      )}
    </fieldset>
  )
}
