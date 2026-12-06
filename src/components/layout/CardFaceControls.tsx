import { TRANSFORM_STYLES, normalizeTransformStyle } from '../../authority/pairedFaceRenderAuthority'
import { useCardStore } from '../../store/useCardStore'

export default function CardFaceControls() {
  const kind = useCardStore((state) => state.cardData.pairedFace?.kind)
  const side = useCardStore((state) => state.cardData.pairedFace?.side)
  const style = useCardStore((state) => state.cardData.transformStyle)
  const choose = useCardStore((state) => state.setPairedFaceKind)
  const editOther = useCardStore((state) => state.editOtherFace)

  return (
    <fieldset className="space-y-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2">
      <legend className="px-1 text-sm font-semibold">Card face format</legend>
      <button type="button" aria-pressed={kind === 'transform'}
        className="studio-empty-cta aria-pressed:ring-2 aria-pressed:ring-[var(--accent)]"
        onClick={() => choose(kind === 'transform' ? null : 'transform')}>Transform</button>
      {kind === 'transform' && (
        <>
          <label className="block text-sm">
            Transform symbol
            <select className="block w-full rounded-lg border px-2 py-1" value={style} onChange={(event) => {
              const state = useCardStore.getState()
              state.setField('transformStyle', normalizeTransformStyle(event.currentTarget.value))
              state.commitState()
            }}>
              {TRANSFORM_STYLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs" role="status">{side === 'front' ? 'Front face' : 'Reverse face'}</span>
            <button type="button" className="studio-empty-cta" onClick={editOther}>
              {side === 'front' ? 'Edit reverse face' : 'Edit front face'}
            </button>
          </div>
        </>
      )}
    </fieldset>
  )
}
