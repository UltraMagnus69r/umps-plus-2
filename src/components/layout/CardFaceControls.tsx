import { TRANSFORM_STYLES, normalizeTransformStyle } from '../../authority/pairedFaceRenderAuthority'
import { useCardStore } from '../../store/useCardStore'

export default function CardFaceControls() {
  const kind = useCardStore((state) => state.cardData.pairedFace?.kind)
  const style = useCardStore((state) => state.cardData.transformStyle)
  const choose = useCardStore((state) => state.setPairedFaceKind)

  return (
    <fieldset className="space-y-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2">
      <legend className="px-1 text-sm font-semibold">Card face format</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={kind === 'transform'}
          onChange={(event) => choose(event.currentTarget.checked ? 'transform' : null)} />
        Transform
      </label>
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
        </>
      )}
    </fieldset>
  )
}
