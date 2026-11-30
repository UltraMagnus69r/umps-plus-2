import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, CloudDownload, FileImage, ImagePlus, Plus } from 'lucide-react'
import { normalizeRequestedLayoutSwitch } from '../../authority/layoutRegistry'
import { isCardEffectivelyEmptyForGuidance } from '../../authority/guidanceAuthority'
import { migrateDesignPayload, useCardStore } from '../../store/useCardStore'
import LayoutThumbnailPicker from './LayoutThumbnailPicker'
import SidebarLeft from './SidebarLeft'
import SidebarRight from './SidebarRight'
import StudioCanvas from './StudioCanvas'
import StudioMoreMenu from './StudioMoreMenu'
import type { CreatorImportMode } from './ScryfallImportSection'
import './creatorStudio.css'

const ScryfallImportSection = lazy(() => import('./ScryfallImportSection'))
const FINAL_STEP = 5
const STEPS = [
  { label: 'Start', heading: 'How do you want to start?', hint: 'Pick a starting point for your card.' },
  { label: 'Style', heading: 'Choose a style', hint: 'Preview frames with your pointer or keyboard. Select a frame to apply it.' },
  { label: 'Card Details', heading: 'Give your card a name', hint: 'Add the name, mana cost, and type that appear on the face.' },
  { label: 'Rules & Stats', heading: 'Decide what your card does', hint: 'Add rules and the stats your frame uses. Flavor and collector details are optional.' },
  { label: 'Art', heading: 'Add your artwork', hint: 'Upload an image, then drag or zoom it in the preview. You can continue with a blank art area.' },
  { label: 'Review & Finish', heading: 'Your card is ready to review', hint: 'Save an editable copy, export an image, or arrange it on a print sheet.' },
] as const

const START_CHOICES = [
  { id: 'scratch', title: 'Start from scratch', detail: 'Build a card with your own text and artwork.', icon: Plus },
  { id: 'editable', title: 'Customize a Scryfall card', detail: 'Import a printing as an editable starting point.', icon: CloudDownload },
  { id: 'proxy', title: 'Use a full card from Scryfall', detail: 'Use the complete image of an existing printing.', icon: FileImage },
  { id: 'url', title: 'Use a full card from an image URL', detail: 'Use a linked image as the complete card face.', icon: ImagePlus },
] as const

type StartChoice = 'scratch' | CreatorImportMode | 'loaded' | 'resume'
export type CreatorProgress = { step: number; reached: number; choice: StartChoice | null }
export const INITIAL_CREATOR_PROGRESS: CreatorProgress = { step: 0, reached: 0, choice: null }

type Props = {
  progress: CreatorProgress
  onProgress: (progress: CreatorProgress) => void
  onAdvanced: () => void
  onSave: () => void
  onExport: () => void
  onPrint: () => void
  askForNewCard: boolean
  onKeepWorking: () => void
}

function Options({ label, children }: { label: string; children: ReactNode }) {
  return <details className="creator-options"><summary>{label}</summary>{children}</details>
}

function clearCreatorPreview() {
  useCardStore.setState({ creatorLayoutPreview: null, creatorStylePreview: {} })
}

export default function CreatorStudio({
  progress, onProgress, onAdvanced, onSave, onExport, onPrint, askForNewCard, onKeepWorking,
}: Props) {
  const { step, reached, choice } = progress
  const layout = useCardStore((state) => state.cardData.layout)
  const clone = useCardStore((state) => state.cardData.clonedCardImage)
  const hidden = useCardStore((state) => state.currentLayout === 'Hidden')
  const hasDraft = useCardStore((state) => !isCardEffectivelyEmptyForGuidance({
    ...state.cardData, artImage: state.cardData.artImage ?? '',
  }))
  const importBusy = useCardStore((state) =>
    state.scryfallImportStatus.status === 'loading' || state.scryfallCloneApplyStatus.status === 'loading',
  )
  const printOnly = useCardStore((state) => state.getActiveLayoutCapabilities().printOnlyStaticFrame)
  const needsName = useCardStore((state) =>
    !state.getActiveLayoutCapabilities().suppressNameBarTextRendering && !state.cardData.name.trim(),
  )
  const [imageUrl, setImageUrl] = useState('')
  const [startError, setStartError] = useState('')
  const [imageReady, setImageReady] = useState(false)
  const [loadingCard, setLoadingCard] = useState(false)
  const [confirmedImport, setConfirmedImport] = useState(false)
  const loadInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const content = useRef<HTMLElement>(null)
  const previousStep = useRef(step)

  useEffect(() => {
    if (!hidden || !clone) {
      setImageReady(false)
      return
    }
    setImageReady(false)
    const image = new Image()
    if (!clone.startsWith('data:')) image.crossOrigin = 'anonymous'
    image.onload = () => { setImageReady(true); setStartError('') }
    image.onerror = () => setStartError('This image could not be loaded for printing. Try another image URL.')
    image.src = clone
    return () => { image.onload = null; image.onerror = null }
  }, [clone, hidden])

  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    content.current?.scrollTo(0, 0)
    heading.current?.focus()
  }, [step])

  useEffect(() => clearCreatorPreview, [])

  function moveTo(next: number) {
    clearCreatorPreview()
    onProgress({ ...progress, step: next })
  }

  function begin(choice: StartChoice) {
    const state = useCardStore.getState()
    if (choice !== 'resume' && state.designDirty && !window.confirm('Replace the current unsaved draft?')) return
    if (choice === 'scratch') state.resetCard()
    setStartError('')
    setImageUrl('')
    setConfirmedImport(false)
    onProgress({ ...INITIAL_CREATOR_PROGRESS, choice })
  }

  async function loadCard(file: File) {
    setStartError('')
    if (useCardStore.getState().designDirty && !window.confirm('Replace the current unsaved draft with this card?')) return
    setLoadingCard(true)
    try {
      const snapshot = migrateDesignPayload(JSON.parse(await file.text()))
      if (!snapshot) throw new Error('Unsupported file')
      useCardStore.getState().hydrateFromDesign(snapshot)
      onProgress({ ...INITIAL_CREATOR_PROGRESS, choice: 'loaded' })
    } catch {
      setStartError('This file could not be opened. Choose a card saved from PipMint.')
    } finally {
      setLoadingCard(false)
    }
  }

  const importMode = choice === 'editable' || choice === 'proxy' || choice === 'url' ? choice : null
  const fullFace = hidden && Boolean(clone) && choice !== 'scratch'
  const activeSteps = fullFace ? [0, FINAL_STEP] : printOnly ? [0, 1, FINAL_STEP] : [0, 1, 2, 3, 4, FINAL_STEP]
  const stepIndex = activeSteps.indexOf(step)
  const startReady = choice === 'scratch' || choice === 'loaded' || choice === 'resume'
    || (choice === 'editable' ? confirmedImport || reached > 0 : Boolean(importMode && imageReady))
  const unlocked = !fullFace && !printOnly && needsName ? Math.min(reached, 2) : reached
  const canContinue = step === 0 ? startReady && !loadingCard && !importBusy && (!fullFace || imageReady) : step !== 2 || !needsName

  function advance() {
    if (!canContinue) return
    const next = activeSteps[stepIndex + 1]
    if (next == null) return
    clearCreatorPreview()
    onProgress({ ...progress, step: next, reached: Math.max(reached, next) })
  }

  function chooseLayout(next: typeof layout) {
    const state = useCardStore.getState()
    const normalized = normalizeRequestedLayoutSwitch(state.cardData.layout, next)
    clearCreatorPreview()
    if (state.cardData.layout.family === normalized.family && state.cardData.layout.variant === normalized.variant) return
    state.setLayout(normalized)
    state.commitState()
    onProgress({ ...progress, reached: Math.min(reached, 1) })
  }

  function newCard() {
    useCardStore.getState().resetCard()
    onKeepWorking()
    onProgress(INITIAL_CREATOR_PROGRESS)
  }

  return (
    <div className="creator-studio">
      <header className="creator-header">
        <img src="./pipmint-logo-horizontal.png" alt="PipMint" width={132} height={36} />
        <span>Creator Mode</span>
        <button type="button" onClick={() => { clearCreatorPreview(); onAdvanced() }}>Advanced Mode</button>
      </header>
      <div className="creator-workspace">
        <nav className="creator-steps" aria-label="Card creation steps">
          {activeSteps.map((index, position) => (
            <button key={index} type="button" disabled={index > unlocked}
              aria-current={step === index ? 'step' : undefined} onClick={() => moveTo(index)}>
              <span className="creator-step-marker" aria-hidden="true">
                {index < step ? <Check size={14} /> : position + 1}
              </span>
              {STEPS[index].label}
            </button>
          ))}
        </nav>
        <main className="creator-editor" ref={content}>
          <h1 ref={heading} tabIndex={-1}>{STEPS[step].heading}</h1>
          <p className="creator-hint">{STEPS[step].hint}</p>
          {step === 0 && <>
            <div className="creator-start-choices">
              {START_CHOICES.map(({ id, title, detail, icon: Icon }) => (
                <button key={id} type="button" aria-pressed={choice === id} disabled={loadingCard || importBusy} onClick={() => { if (choice !== id) begin(id) }}>
                  <Icon size={21} aria-hidden="true" />
                  <span><strong>{title}</strong><small>{detail}</small></span>
                </button>
              ))}
            </div>
            <div className="creator-actions">
              <button type="button" disabled={loadingCard || importBusy} onClick={() => loadInput.current?.click()}>Load Card</button>
              {hasDraft && !choice && <button type="button" onClick={() => begin('resume')}>Continue current draft</button>}
              <input ref={loadInput} type="file" accept=".json,application/json" hidden onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void loadCard(file)
              }} />
            </div>
            {importMode && <div className="creator-import">
              <Suspense fallback={<p role="status">Loading import options…</p>}>
                <ScryfallImportSection key={importMode} creatorMode={importMode} cardImageUrl={imageUrl}
                  setCardImageUrl={setImageUrl} onEditableImported={() => setConfirmedImport(true)} />
              </Suspense>
            </div>}
            {(choice === 'loaded' || choice === 'resume' || choice === 'scratch') &&
              <p role="status">{choice === 'scratch' ? 'Blank card selected.' : 'Your draft is ready.'}</p>}
            {startError && <p role="alert">{startError}</p>}
          </>}
          {step === 1 && <>
            <LayoutThumbnailPicker layout={layout}
              onSelectFamily={(family) => chooseLayout({ ...layout, family })}
              onSelectVariant={(variant) => chooseLayout({ ...layout, variant })}
              onPreview={(next) => useCardStore.setState({
                creatorLayoutPreview: next ? normalizeRequestedLayoutSwitch(layout, next) : null,
              })} />
            <SidebarRight inspectorSegment="look" creatorSections={['identity']} />
            <Options label="Customize borders, frame pieces, and panels">
              <SidebarRight inspectorSegment="look" creatorSections={['frame-options', 'panels']} />
            </Options>
          </>}
          {step === 2 && <>
            <SidebarLeft inspectorSegment="content" creatorSections={['core', 'type']} />
            {needsName && <p className="creator-hint">Enter a card name to continue. Leave mana cost blank if the card has none.</p>}
          </>}
          {step === 3 && <>
            <SidebarLeft inspectorSegment="content" creatorSections={['text']} />
            <Options label="Edit collector information">
              <SidebarLeft inspectorSegment="details" creatorSections={['collector']} />
            </Options>
          </>}
          {step === 4 && <SidebarLeft inspectorSegment="content" creatorSections={['art']} />}
          {step === FINAL_STEP && <>
            <div className="creator-finish-actions">
              <button type="button" className="creator-primary" onClick={onSave}>Save Card</button>
              <small>Keep an editable PipMint card file.</small>
              <button type="button" onClick={onExport}>Download PNG</button>
              <small>Export an image with or without bleed.</small>
              <button type="button" onClick={onPrint}>Print</button>
              <small>Arrange fronts and backs on a print sheet.</small>
              <button type="button" onClick={onAdvanced}>Open in Advanced Mode</button>
              <small>Continue editing in the full Studio.</small>
            </div>
            <Options label="Preview guides and more actions">
              <SidebarRight inspectorSegment="details" creatorSections={['settings']} />
              <StudioMoreMenu onOpenSave={onSave} onOpenPrint={onPrint} />
            </Options>
          </>}
        </main>
        <div className="creator-preview" aria-label="Live card preview">
          <StudioCanvas creatorPreview onRequestSegment={() => {}} onRequestImport={() => {}} />
        </div>
        <footer className="creator-footer">
          {stepIndex > 0 && <button type="button" onClick={() => moveTo(activeSteps[stepIndex - 1])}><ChevronLeft size={17} />Back</button>}
          {step < FINAL_STEP && <button type="button" className="creator-primary" onClick={advance} disabled={!canContinue}>
            {step === 4 ? 'Review card' : 'Continue'}<ChevronRight size={17} />
          </button>}
        </footer>
      </div>
      {askForNewCard && <>
        <button type="button" className="studio-sheet-backdrop" aria-label="Keep working on this card" onClick={onKeepWorking} />
        <section className="studio-sheet studio-sheet--save" role="dialog" aria-modal="true" aria-labelledby="creator-saved-title">
          <h2 id="creator-saved-title">Start another card?</h2>
          <p className="creator-hint">Your editable card file was saved.</p>
          <div className="creator-actions">
            <button type="button" className="creator-primary" onClick={newCard}>Start New Card</button>
            <button type="button" autoFocus onClick={onKeepWorking}>Keep Working</button>
          </div>
        </section>
      </>}
    </div>
  )
}
