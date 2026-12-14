import { memo, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { UI_PANEL_OVERLAY } from '../../authority/panelSurfaceAuthority'
import { UI_TEXT_LABEL_SEMIBOLD, UI_TEXT_METADATA, UI_TEXT_SECTION_HEADER } from '../../authority/typographyAuthority'
import BaseModal from './BaseModal'
import AppearanceThemeControl from '../ui/AppearanceThemeControl'
import { isPipmintDesktop } from '../../services/customAssets/customAssetsBridge'
import {
  CUSTOM_ASSET_KIND_LABELS,
  CUSTOM_ASSET_KINDS,
  type CustomAssetKind,
} from '../../services/customAssets/types'
import { useCustomAssetsStore } from '../../store/useCustomAssetsStore'

function AssetKindSection({ kind }: { kind: CustomAssetKind }) {
  const assets = useCustomAssetsStore((s) => s.assets[kind])
  const upload = useCustomAssetsStore((s) => s.upload)
  const remove = useCustomAssetsStore((s) => s.remove)
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  return (
    <section className="space-y-2 border-t border-neutral-200 pt-3 dark:border-[var(--sb-border)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className={UI_TEXT_LABEL_SEMIBOLD}>{CUSTOM_ASSET_KIND_LABELS[kind]}</h3>
        <button
          type="button"
          className="sidebar-btn-secondary ui-focus-ring h-8 rounded-xl border px-3 text-xs font-semibold"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          Upload
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            setBusy(true)
            try {
              await upload(kind, file)
            } finally {
              setBusy(false)
            }
          }}
        />
      </div>
      {assets.length === 0 ? (
        <p className={`${UI_TEXT_METADATA} text-neutral-500`}>No custom uploads yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-[var(--sb-border)] dark:bg-[var(--sb-surface)]"
            >
              <div className="aspect-square bg-neutral-100 dark:bg-neutral-900">
                <img src={asset.src} alt="" className="h-full w-full object-contain" draggable={false} />
              </div>
              <div className="flex items-start justify-between gap-1 px-2 py-1.5">
                <span className="truncate text-[11px] font-medium text-neutral-800 dark:text-neutral-100">
                  {asset.name}
                </span>
                <button
                  type="button"
                  className="shrink-0 text-[11px] font-semibold text-red-600 hover:underline dark:text-red-400"
                  onClick={() => void remove(kind, asset.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function SettingsModalBody({ onClose }: { onClose: () => void }) {
  const error = useCustomAssetsStore((s) => s.error)
  const desktop = isPipmintDesktop()

  return (
    <div
      className={`${UI_PANEL_OVERLAY} relative flex w-[min(94vw,640px)] max-w-[94vw] flex-col overflow-hidden`}
      style={{ maxHeight: 'min(88vh, 900px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pipmint-settings-title"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-[var(--sb-border)]">
        <h2 id="pipmint-settings-title" className={UI_TEXT_SECTION_HEADER}>
          Settings
        </h2>
        <button
          type="button"
          className="ui-focus-ring rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          aria-label="Close settings"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-auto px-4 py-4">
        <AppearanceThemeControl />

        <div className="space-y-1">
          <h3 className={UI_TEXT_LABEL_SEMIBOLD}>Custom assets</h3>
          <p className={`${UI_TEXT_METADATA} text-neutral-500`}>
            Upload permanent images for outer borders, inner borders, watermarks, and expansion symbols.
            They appear under a <strong>CUSTOM</strong> section in those pickers. PKMN layouts are unchanged.
          </p>
          {desktop ? (
            <p className={`${UI_TEXT_METADATA} text-neutral-500`}>
              Desktop files are stored in this app’s userData <code className="text-[11px]">custom-assets/</code> folder
              and survive restarts (no website login required).
            </p>
          ) : (
            <p className={`${UI_TEXT_METADATA} text-neutral-500`}>
              In the browser, uploads are kept in this device’s IndexedDB for this origin.
            </p>
          )}
          {error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : null}
        </div>

        {CUSTOM_ASSET_KINDS.map((kind) => (
          <AssetKindSection key={kind} kind={kind} />
        ))}
      </div>
    </div>
  )
}

function SettingsModal() {
  const open = useCustomAssetsStore((s) => s.settingsOpen)
  const closeSettings = useCustomAssetsStore((s) => s.closeSettings)
  const hydrate = useCustomAssetsStore((s) => s.hydrate)

  useEffect(() => {
    if (open) void hydrate()
  }, [open, hydrate])

  return (
    <BaseModal
      open={open}
      onClose={closeSettings}
      zIndexVar="--ui-z-modal-quick-view"
      lockBodyScroll
      backdropLayout="centered"
    >
      {open ? <SettingsModalBody onClose={closeSettings} /> : null}
    </BaseModal>
  )
}

export default memo(SettingsModal)
