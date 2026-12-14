import { useId } from 'react'
import { useAppearanceTheme } from '../../hooks/useAppearanceTheme'
import type { AppearanceTheme } from '../../theme/appearanceTheme'
import { UI_TEXT_LABEL_MD } from '../../authority/typographyAuthority'
import { isPipmintDesktop } from '../../services/customAssets/customAssetsBridge'
import { useCustomAssetsStore } from '../../store/useCustomAssetsStore'

const OPTIONS: { id: AppearanceTheme; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
]

/** Settings pill control — Dark | Light (default), persisted via useAppearanceTheme. */
export default function AppearanceThemeControl() {
  const [theme, setTheme] = useAppearanceTheme()
  const labelId = useId()
  const openSettings = useCustomAssetsStore((s) => s.openSettings)
  const desktop = isPipmintDesktop()

  return (
    <div className="space-y-1.5">
      <div className={UI_TEXT_LABEL_MD} id={labelId}>
        Appearance
      </div>
      <div
        className="studio-segmented w-full"
        role="radiogroup"
        aria-labelledby={labelId}
      >
        {OPTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            className="studio-segmented__btn flex-1"
            onClick={() => setTheme(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="ui-focus-ring w-full rounded-xl border border-neutral-200 px-3 py-2 text-left text-xs font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-[var(--sb-border)] dark:text-neutral-200 dark:hover:bg-neutral-800"
        onClick={() => openSettings()}
      >
        {desktop ? 'Custom assets (File → Settings)…' : 'Custom assets Settings…'}
      </button>
    </div>
  )
}
