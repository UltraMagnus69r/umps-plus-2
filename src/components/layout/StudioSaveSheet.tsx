import CardLibrary from './CardLibrary'
import { useCallback, useId, useState } from 'react'
import {
  Check,
  Download,
  FileJson2,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  X,
} from 'lucide-react'
import { shallow } from 'zustand/shallow'
import { pickFile } from '../../services/desktop/pickFiles'
import { migrateDesignPayload, useCardStore } from '../../store/useCardStore'
import { saveDesign } from '../../utils/fileUtils'
import {
  UI_ACTION_SUCCESS_SURFACE,
  UI_ASYNC_SPINNER_SM,
} from '../../authority/stateFeedbackAuthority'
import { UI_FOCUS_RING_CONTROL } from '../../authority/panelSurfaceAuthority'
import { UI_TEXT_FOOTER_INPUT } from '../../authority/typographyAuthority'
import ExportOptionsControls from '../ui/ExportOptionsControls'
import PrimaryActionButton from '../ui/PrimaryActionButton'
import SecondaryUtilityButton from '../ui/SecondaryUtilityButton'

type Props = {
  open: boolean
  onClose: () => void
  onCardSaved?: () => void
  exportOnly?: boolean
}

const INPUT_CLASS =
  `h-10 w-full rounded-[var(--radius-control)] px-3 ${UI_TEXT_FOOTER_INPUT} ${UI_FOCUS_RING_CONTROL} outline-none ` +
  'border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]'

export default function StudioSaveSheet({ open, onClose, onCardSaved, exportOnly = false }: Props) {
  const pairedKind = useCardStore((s) => s.cardData.pairedFace?.kind)
  const exportBothFaces = pairedKind === 'transform'
  const [activeFormat, setActiveFormat] = useState<'png' | 'pdf'>('png')
  const [saveError, setSaveError] = useState('')
  const creatorSave = Boolean(onCardSaved) && !exportOnly
  const bleedId = useId()
  const {
    filename,
    filenameSlug,
    filenameFieldDirty,
    setField,
    commitState,
    exportCardImage,
    asyncExport,
    hydrateFromDesign,
    setAsyncStatus,
    asyncDesignLoad,
    markDesignSaved,
  } = useCardStore(
    (s) => ({
      filename: s.cardData.filename,
      filenameSlug: s.cardData.filenameSlug,
      filenameFieldDirty: s.isFieldDirty.filename,
      setField: s.setField,
      commitState: s.commitState,
      exportCardImage: s.exportCardImage,
      asyncExport: s.asyncStatus.export,
      hydrateFromDesign: s.hydrateFromDesign,
      setAsyncStatus: s.setAsyncStatus,
      asyncDesignLoad: s.asyncStatus.designLoad,
      markDesignSaved: s.markDesignSaved,
    }),
    shallow,
  )

  const handleSaveJson = useCallback(() => {
    setSaveError('')
    const st = useCardStore.getState()
    void saveDesign(
      st.getDesignSnapshot(),
      st.cardData.filename,
      st.cardData.filenameSlug,
      st.isFieldDirty.filename,
    ).then(() => {
      markDesignSaved()
      onCardSaved?.()
    }).catch(() => setSaveError('Could not save the card. Try again.'))
  }, [markDesignSaved, onCardSaved])

  const handleLoadJson = useCallback(
    (file: File) => {
      setAsyncStatus('designLoad', 'loading')
      const reader = new FileReader()
      reader.onerror = () => {
        setAsyncStatus('designLoad', 'error', 'Failed to read file')
        setTimeout(() => setAsyncStatus('designLoad', 'idle'), 2000)
      }
      reader.onload = () => {
        try {
          const text = typeof reader.result === 'string' ? reader.result : ''
          const parsed = JSON.parse(text) as unknown
          const migrated = migrateDesignPayload(parsed)
          if (migrated) {
            hydrateFromDesign(migrated)
            setAsyncStatus('designLoad', 'success')
          } else {
            setAsyncStatus('designLoad', 'error', 'Unsupported design schema')
          }
        } catch {
          setAsyncStatus('designLoad', 'error', 'Invalid design file')
        }
        setTimeout(() => setAsyncStatus('designLoad', 'idle'), 2000)
      }
      reader.readAsText(file)
    },
    [hydrateFromDesign, setAsyncStatus],
  )

  if (!open) return null

  return (
    <>
      <button type="button" className="studio-sheet-backdrop" aria-label="Close save sheet" onClick={onClose} />
      <div
        className="studio-sheet studio-sheet--save"
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-save-title"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 id="studio-save-title" className="text-[1.05rem] font-semibold tracking-[-0.02em]">
              {exportOnly ? 'Download card' : creatorSave ? 'Save Card' : 'Save'}
            </h2>
            <p className="mt-1 text-[0.8125rem] text-[var(--text-secondary)]">
              {exportOnly
                ? 'Choose the output size and whether to include bleed.'
                : creatorSave
                  ? 'Save an editable PipMint card file.'
                  : 'Save or load an editable card, or download a PNG or PDF with bleed or trim.'}
            </p>
          </div>
          <button
            type="button"
            className="ui-focus-ring rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-inset)]"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!exportOnly && <CardLibrary onLoad={onClose} />}
        <label className="mb-1 block text-[0.75rem] font-semibold text-[var(--text-secondary)]" htmlFor="studio-filename">
          Filename
        </label>
        <input
          id="studio-filename"
          value={filenameFieldDirty ? (filename ?? '') : (filenameSlug ?? '')}
          onChange={(e) => setField('filename', e.target.value)}
          onBlur={() => commitState()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
          }}
          className={`${INPUT_CLASS} mb-4`}
          placeholder="Enter filename…"
        />

        {!exportOnly && <div className={`mb-4 grid grid-cols-1 gap-2 ${creatorSave ? '' : 'sm:grid-cols-2'}`}>
          <SecondaryUtilityButton
            onClick={handleSaveJson}
            ariaLabel="Save Card"
            className="!w-full !justify-center"
          >
            <FileJson2 className="h-3.5 w-3.5" aria-hidden />
            <span>Save Card</span>
          </SecondaryUtilityButton>
          {!creatorSave && <>
          <SecondaryUtilityButton
            onClick={() => {
              void (async () => {
                const file = await pickFile({
                  accept: '.json,application/json',
                  title: 'Load Card',
                })
                if (file) handleLoadJson(file)
              })()
            }}
            disabled={asyncDesignLoad.status === 'loading'}
            ariaLabel="Load Card"
            className={`!w-full !justify-center ${asyncDesignLoad.status === 'success' ? UI_ACTION_SUCCESS_SURFACE : ''}`}
          >
            {asyncDesignLoad.status === 'loading' ? (
              <span className={UI_ASYNC_SPINNER_SM} aria-hidden />
            ) : asyncDesignLoad.status === 'success' ? (
              <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden />
            ) : (
              <FolderOpen className="h-3.5 w-3.5" aria-hidden />
            )}
            <span>Load Card</span>
          </SecondaryUtilityButton>
          </>}
        </div>}
        {!exportOnly && saveError && <p role="alert" className="mb-3 text-sm">{saveError}</p>}

        {!creatorSave && <>
        <div className="mb-1 text-[0.75rem] font-semibold text-[var(--text-secondary)]">Export card</div>
        <div className="mb-4">
          <ExportOptionsControls disabled={asyncExport.status === 'loading'} bleedCheckboxId={bleedId} />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {(['png', 'pdf'] as const).map((format) => {
            const active = activeFormat === format
            const success = active && asyncExport.status === 'success'
            const Icon = success ? Check : format === 'pdf' ? FileText : ImageIcon
            const label = format === 'pdf' ? 'PDF' : exportBothFaces ? 'PNGs' : 'PNG'
            return (
              <PrimaryActionButton
                key={format}
                onClick={() => {
                  setActiveFormat(format)
                  void exportCardImage(format)
                }}
                disabled={asyncExport.status === 'loading'}
                ariaLabel={'Download card as ' + format.toUpperCase()}
                className={`w-full !justify-center ${success ? UI_ACTION_SUCCESS_SURFACE : ''}`}
              >
                {active && asyncExport.status === 'loading' ? (
                  <span className={UI_ASYNC_SPINNER_SM} aria-hidden />
                ) : (
                  <Icon className="h-4 w-4" aria-hidden />
                )}
                <span>Download {label}</span>
                <Download className="h-3.5 w-3.5 opacity-70" aria-hidden />
              </PrimaryActionButton>
            )
          })}
        </div>
        {pairedKind === 'modal' && <p className="mt-2 text-xs">PDF includes both faces. PNG saves the current face.</p>}
        {exportBothFaces && (
          <p className="mt-2 text-xs">Front and back save as two PNGs or one two-page PDF.</p>
        )}
        {asyncExport.status === 'error' && <p role="alert">{asyncExport.message}</p>}
        </>}
      </div>
    </>
  )
}
