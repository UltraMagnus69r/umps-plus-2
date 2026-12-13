import { PRE_MODERN_RULES_TEXT_BOX_OPTIONS } from '../../data/preModernRulesTextBoxOptions'
import { useCardStore } from '../../store/useCardStore'

export default function RulesBackgroundControl() {
  const material = useCardStore((state) => state.cardData.rulesPanelMaterial)
  const legacyMaterial = useCardStore((state) => state.cardData.preModernRulesTextBoxId)
  const caps = useCardStore((state) => state.getActiveLayoutCapabilities())
  if (caps.printOnlyStaticFrame || (caps.suppressRulesTextRendering && !caps.supportsPreparedChrome) ||
    !(caps.supportsRulesTextBoxTexture || caps.supportsPreModernTextBoxFrame ||
      caps.supportsPlaneswalkerModernV2Layout || caps.supportsPreparedChrome)) return null

  const legacyUsesPanel = caps.supportsPreModernTextBoxFrame || caps.supportsPlaneswalkerModernV2Layout
  const inherited = legacyUsesPanel && legacyMaterial !== 'white'
    ? PRE_MODERN_RULES_TEXT_BOX_OPTIONS.find(({ id }) => id === legacyMaterial)?.label
    : null

  return (
    <label className="block space-y-1 text-sm">
      <span>Rules box material</span>
      <select value={material} aria-label="Rules box material"
        className="block h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3"
        onChange={(event) => {
          const store = useCardStore.getState()
          store.setField('rulesPanelMaterial', event.currentTarget.value)
          store.commitState()
        }}>
        <option value="">{inherited ? `From frame (${inherited})` : 'From frame'}</option>
        {PRE_MODERN_RULES_TEXT_BOX_OPTIONS.map(({ id, label }) => (
          <option key={id} value={id}>{id === 'none' ? 'Plain white' : label}</option>
        ))}
      </select>
    </label>
  )
}
