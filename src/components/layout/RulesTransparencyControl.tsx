import { defaultTreatment, treatments, textFields, type TextField } from '../../authority/readability'
import { useCardStore } from '../../store/useCardStore'
import SwitchRow from '../ui/SwitchRow'

export default function RulesTransparencyControl() {
  const transparent = useCardStore((state) => state.cardData.rulesPanelTransparent)
  const opacity = useCardStore((state) => state.cardData.rulesPanelOpacity)
  const settings = useCardStore(s => s.cardData.readability)
  const fog = useCardStore((state) => state.cardData.rulesFogOpacity)
  return (
    <div className="space-y-2">
    <SwitchRow label="Transparent rules box" ariaLabel="Transparent rules box" checked={transparent}
      onToggle={() => {
        const state = useCardStore.getState()
        state.setField('rulesPanelTransparent', !transparent)
        state.commitState()
      }} />
    {transparent && (
      <label className="block text-sm">
        Box opacity <output>{opacity}%</output>
        <input type="range" min={0} max={100} step={1} value={opacity}
          aria-label="Rules box opacity" className="block w-full"
          onChange={(event) => {
            const store = useCardStore.getState()
            store.setField('rulesPanelOpacity', Number(event.currentTarget.value))
          }}
          onPointerUp={() => useCardStore.getState().commitState()}
          onKeyUp={() => useCardStore.getState().commitState()}
          onBlur={() => useCardStore.getState().commitState()} />
      </label>
    )}
    <details className="space-y-2">
      <summary className="cursor-pointer text-sm font-medium">Text readability</summary>
      <p className="text-xs">For text over artwork. Adaptive ink respects custom colors.</p>
      {(Object.keys(textFields) as TextField[]).map(field => (
        <label className="block text-sm" key={field}>{textFields[field]}
          <select className="block w-full rounded border p-1" value={settings?.[field] ?? defaultTreatment}
            onChange={event => {
              const store = useCardStore.getState()
              store.setField('readability', { ...store.cardData.readability, [field]: event.target.value })
              store.commitState()
            }}>
            {Object.entries(treatments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      ))}
    <label className="block text-sm">
      Fog opacity <output>{fog}%</output>
      <input type="range" min={0} max={100} step={1} value={fog}
        aria-label="Rules and flavor fog opacity" className="block w-full"
        onChange={(event) => useCardStore.getState().setField('rulesFogOpacity', Number(event.currentTarget.value))}
        onPointerUp={() => useCardStore.getState().commitState()}
        onKeyUp={() => useCardStore.getState().commitState()}
        onBlur={() => useCardStore.getState().commitState()} />
      <span className="text-xs">Behind text over art or transparent boxes. Set to 0% to turn off.</span>
    </label>
    </details>
    </div>
  )
}
