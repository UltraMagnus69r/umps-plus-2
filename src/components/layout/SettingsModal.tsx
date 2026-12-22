import { memo, useEffect, useState } from 'react'
import { importImages } from '../../services/customAssets/importImages'
import { Check, X } from 'lucide-react'
import { UI_PANEL_OVERLAY } from '../../authority/panelSurfaceAuthority'
import { UI_TEXT_LABEL_SEMIBOLD, UI_TEXT_METADATA, UI_TEXT_SECTION_HEADER } from '../../authority/typographyAuthority'
import BaseModal from './BaseModal'
import AppearanceThemeControl from '../ui/AppearanceThemeControl'
import { isPipmintDesktop } from '../../services/customAssets/customAssetsBridge'
import { pickFile } from '../../services/desktop/pickFiles'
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
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <section className="space-y-2 border-t border-neutral-200 pt-3 dark:border-[var(--sb-border)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className={UI_TEXT_LABEL_SEMIBOLD}>{CUSTOM_ASSET_KIND_LABELS[kind]}</h3>
        <button
          type="button"
          className="sidebar-btn-secondary ui-focus-ring h-8 rounded-xl border px-3 text-xs font-semibold"
          disabled={busy}
          onClick={() => {
            void (async () => {
              setBusy(true)
              setStatus('')
              try {
                const file = await pickFile({
                  accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.zip',
                  title: `Upload ${CUSTOM_ASSET_KIND_LABELS[kind]}`,
                })
                if (!file) return
                setStatus('Importing…')
                const { saved, failed } = await importImages(file, image => upload(kind, image))
                setStatus(`${saved} saved` + (failed.length
                  ? ` · ${failed.length} failed (${failed.slice(0, 3).join(', ')})` : ''))
              } catch (error) {
                setStatus(error instanceof Error ? error.message : 'Import failed')
              } finally {
                setBusy(false)
              }
            })()
          }}
        >
          Upload image or ZIP
        </button>
      </div>
      <p role="status" className="text-xs break-words">{status}</p>
      {assets.length === 0 ? (
        <p className={`${UI_TEXT_METADATA} text-neutral-500`}>No custom uploads yet.</p>
      ) : (
        <ul className="max-h-48 space-y-1 overflow-auto">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-[var(--sb-border)] dark:bg-[var(--sb-surface)]"
            >
              <div className="flex items-center gap-2 px-2 py-1.5">
                <Check size={16} aria-label="Saved" className="shrink-0 text-green-600 dark:text-green-400" />
                <span className="flex-1 truncate text-xs" title={asset.name}>
                  {asset.name}.{asset.ext}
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
            Upload an image or a ZIP of PNG, JPEG, GIF, WebP or SVG files to each category. A green check means the image is saved and available.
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
