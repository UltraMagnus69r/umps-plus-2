import { useCardStore } from '../../store/useCardStore'
import SwitchRow from '../ui/SwitchRow'

export default function RulesTransparencyControl() {
  const transparent = useCardStore((state) => state.cardData.rulesPanelTransparent)
  return (
    <SwitchRow label="Transparent rules box" ariaLabel="Transparent rules box" checked={transparent}
      onToggle={() => {
        const state = useCardStore.getState()
        state.setField('rulesPanelTransparent', !transparent)
        state.commitState()
      }} />
  )
}
