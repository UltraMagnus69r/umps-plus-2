import { useCardStore } from '../../store/useCardStore'
import SwitchRow from '../ui/SwitchRow'

export default function RulesTransparencyControl() {
  const transparent = useCardStore((state) => state.cardData.rulesPanelTransparent)
  const opacity = useCardStore((state) => state.cardData.rulesPanelOpacity)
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
    </div>
  )
}
