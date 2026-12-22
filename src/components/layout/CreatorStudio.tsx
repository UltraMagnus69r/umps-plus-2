import { Link } from 'react-router-dom'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, CloudDownload, FileImage, ImagePlus, Plus } from 'lucide-react'
import { isCardEffectivelyEmptyForGuidance } from '../../authority/guidanceAuthority'
import {
  shouldShowCrownArmorSelectors,
  shouldShowPlateGeometry,
  shouldShowPreModernTextBoxSelector,
  shouldShowSpellTextBoxSelector,
  shouldShowTypeLineSection,
} from '../../authority/progressiveDisclosureAuthority'
import { pickFile } from '../../services/desktop/pickFiles'
import { migrateDesignPayload, useCardStore } from '../../store/useCardStore'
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
  { label: 'Art', heading: 'Add your artwork', hint: 'Upload or generate an image, then drag or zoom it in the preview. You can continue with a blank art area.' },
  { label: 'Review & Finish', heading: 'Your card is ready to review', hint: 'Save an editable copy, download a PNG or PDF, or arrange it on a print sheet.' },
] as const

const START_CHOICES = [
  { id: 'scratch', title: 'Start from scratch', detail: 'Build a card with your own text and artwork.', icon: Plus },
  { id: 'editable', title: 'Customize a Scryfall card', detail: 'Import a printing as an editable starting point.', icon: CloudDownload },
  { id: 'proxy', title: 'Use a full card from Scryfall', detail: 'Use the complete image of an existing printing.', icon: FileImage },
  { id: 'url', title: 'Use a full card from an image URL', detail: 'Use a linked image as the complete card face.', icon: ImagePlus },
] as const

const STYLE_GROUPS = [
  { id: 'frame', label: 'Frame' },
  { id: 'colors', label: 'Colors' },
  { id: 'inner-border', label: 'Inner Border' },
  { id: 'outer-border', label: 'Outer Border' },
  { id: 'frame-options', label: 'Frame Details' },
  { id: 'panels', label: 'Panels' },
  { id: 'watermark', label: 'Watermark' },
] as const

const STEP_GROUPS = [
  [],
  STYLE_GROUPS,
  [{ id: 'core', label: 'Name & Mana' }, { id: 'type', label: 'Type & Set' }],
  [{ id: 'rules', label: 'Rules & Stats' }, { id: 'flavor', label: 'Flavor Text' }, { id: 'collector', label: 'Collector Details' }],
  [{ id: 'upload', label: 'Add Artwork' }, { id: 'position', label: 'Position Artwork' }, { id: 'land-art', label: 'Land Panel Art' }],
  [{ id: 'settings', label: 'Preview Guides' }, { id: 'reference', label: 'Reference Image' }, { id: 'more', label: 'More Actions' }],
] as const

type EditorGroup = (typeof STEP_GROUPS)[number][number]['id']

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

function clearCreatorPreview() {
  useCardStore.setState({ creatorLayoutPreview: null, creatorStylePreview: {} })
}

export default function CreatorStudio({
  progress, onProgress, onAdvanced, onSave, onExport, onPrint, askForNewCard, onKeepWorking,
}: Props) {
  const { step, reached, choice } = progress
  const layout = useCardStore((state) => state.cardData.layout)
  const cloneApplied = useCardStore((state) => state.scryfallCloneApplyStatus.status === 'success')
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
  const transformSide = useCardStore((state) => state.cardData.pairedFace?.kind === 'transform' ? state.cardData.pairedFace.side : undefined)
  const editOtherFace = useCardStore((state) => state.editOtherFace)
  const [editorGroup, setEditorGroup] = useState<EditorGroup | null>(null)
  const returnEditorFocus = useRef<EditorGroup | null>(null)
  const editorButtons = useRef<Partial<Record<EditorGroup, HTMLButtonElement>>>({})
  const [showStartChoices, setShowStartChoices] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [startError, setStartError] = useState('')
  const [imageReady, setImageReady] = useState(false)
  const [loadingCard, setLoadingCard] = useState(false)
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

  useEffect(() => {
    if (step === 0) return
    content.current?.scrollTo(0, 0)
    if (editorGroup) {
      heading.current?.focus()
    } else if (returnEditorFocus.current) {
      editorButtons.current[returnEditorFocus.current]?.focus()
      returnEditorFocus.current = null
    }
  }, [step, editorGroup])

  function finishEditorGroup() {
    clearCreatorPreview()
    returnEditorFocus.current = editorGroup
    setEditorGroup(null)
  }

  function moveTo(next: number) {
    clearCreatorPreview()
    if (next !== step) setEditorGroup(null)
    onProgress({ ...progress, step: next })
  }

  function begin(choice: StartChoice) {
    const state = useCardStore.getState()
    if (choice !== 'resume' && state.designDirty && !window.confirm('Replace the current unsaved draft?')) return
    if (choice === 'scratch') state.resetCard()
    setStartError('')
    setImageUrl('')
    setShowStartChoices(false)
    const next = choice === 'scratch' ? 1 : choice === 'resume' ? (hidden && clone ? FINAL_STEP : 1) : 0
    onProgress({ choice, step: next, reached: next })
  }

  async function loadCard(file: File) {
    setStartError('')
    if (useCardStore.getState().designDirty && !window.confirm('Replace the current unsaved draft with this card?')) return
    setLoadingCard(true)
    try {
      const snapshot = migrateDesignPayload(JSON.parse(await file.text()))
      if (!snapshot) throw new Error('Unsupported file')
      useCardStore.getState().hydrateFromDesign(snapshot)
      setShowStartChoices(false)
      const next = useCardStore.getState().currentLayout === 'Hidden' ? FINAL_STEP : 1
      onProgress({ choice: 'loaded', step: next, reached: next })
    } catch {
      setStartError('This file could not be opened. Choose a card saved from PipMint.')
    } finally {
      setLoadingCard(false)
    }
  }

  const selectedStart = START_CHOICES.find((option) => option.id === choice)?.title
    ?? (choice === 'loaded' ? 'Loaded card' : 'Current draft')
  const startChoicesVisible = !choice || showStartChoices
  const importMode = choice === 'editable' || choice === 'proxy' || choice === 'url' ? choice : null
  const fullFace = hidden && Boolean(clone) && choice !== 'scratch'
  const activeSteps = fullFace ? [0, FINAL_STEP] : printOnly ? [0, 1, FINAL_STEP] : [0, 1, 2, 3, 4, FINAL_STEP]
  useEffect(() => {
    const applied = choice === 'proxy' ? cloneApplied : choice === 'url' && clone === imageUrl.trim()
    if (step === 0 && applied && fullFace && imageReady) {
      onProgress({ ...progress, step: FINAL_STEP, reached: FINAL_STEP })
    }
  }, [step, choice, cloneApplied, clone, imageUrl, fullFace, imageReady, progress, onProgress])

  const stepIndex = activeSteps.indexOf(step)
  const startReady = choice === 'scratch' || choice === 'loaded' || choice === 'resume'
    || (choice === 'editable' ? reached > 0 : Boolean(importMode && imageReady))
  const unlocked = !fullFace && !printOnly && needsName ? Math.min(reached, 2) : reached
  const canContinue = step === 0 ? startReady && !loadingCard && !importBusy && (!fullFace || imageReady) : step !== 2 || !needsName

  function advance() {
    if (!canContinue) return
    const next = activeSteps[stepIndex + 1]
    if (next == null) return
    clearCreatorPreview()
    onProgress({ ...progress, step: next, reached: Math.max(reached, next) })
  }



  function newCard() {
    useCardStore.getState().resetCard()
    onKeepWorking()
    onProgress(INITIAL_CREATOR_PROGRESS)
  }

  const styleUsesBorders = layout.family !== 'pkmn' && layout.family !== 'space-gothic'
  const capabilities = useCardStore.getState().getActiveLayoutCapabilities()
  const layoutInfo = { layout, layoutFamily: layout.family }
  const availableGroups = STEP_GROUPS[step].filter(({ id }) => {
    if (id === 'land-art') return capabilities.supportsLandSecondaryArtInRulesRegion
    if (id === 'type') return shouldShowTypeLineSection(capabilities, layout)
    if (id === 'frame-options') {
      return shouldShowPlateGeometry(capabilities) || shouldShowCrownArmorSelectors(layoutInfo)
        || shouldShowPreModernTextBoxSelector(layoutInfo) || shouldShowSpellTextBoxSelector(layoutInfo)
    }
    return styleUsesBorders || (id !== 'colors' && id !== 'inner-border' && id !== 'outer-border')
  })
  const activeEditorLabel = availableGroups.find(({ id }) => id === editorGroup)?.label
  const styleIdentityGroup = editorGroup === 'colors' || editorGroup === 'inner-border' || editorGroup === 'outer-border'
    ? editorGroup
    : undefined

  const editorMenu = (
    <div className="creator-style-menu" aria-label={step === FINAL_STEP ? 'Review options' : 'Editing options'}>
      {availableGroups.map(({ id, label }) => (
        <button key={id} type="button"
          ref={(node) => {
            if (node) editorButtons.current[id] = node
            else delete editorButtons.current[id]
          }}
          onClick={() => setEditorGroup(id)}>
          {id === 'rules' && (layout.variant === 'station-artifact' || layout.variant === 'station-land') ? 'Station Ability & Rules' : label}<ChevronRight size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  )

  return (
    <div className="creator-studio">
      <header className="creator-header">
        <Link to="/" aria-label="PipMint home">
          <img src="./pipmint-logo-horizontal.png" alt="PipMint" width={132} height={36} />
        </Link>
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
          {transformSide && (
            <button type="button" className="creator-face-switch" onClick={editOtherFace}>
              <span className="creator-step-marker" aria-hidden="true">⇄</span>
              {transformSide === 'front' ? 'Edit reverse face' : 'Edit front face'}
            </button>
          )}
        </nav>
        <main className="creator-editor" ref={content}>
          <h1 ref={heading} tabIndex={-1}>{activeEditorLabel ?? STEPS[step].heading}</h1>
          {!editorGroup && <p className="creator-hint">
            {step === 0 && choice ? 'Set up your chosen starting point.' : step === 1 ? 'Choose what you want to customize.' : STEPS[step].hint}
          </p>}
          {step === 0 && <>
            {choice && <div className="creator-start-summary">
              <strong>{selectedStart}</strong>
              <button type="button" aria-expanded={startChoicesVisible} aria-controls="creator-start-options"
                onClick={() => setShowStartChoices((visible) => !visible)}>
                {startChoicesVisible ? 'Hide options' : 'Change'}
              </button>
            </div>}
            <div id="creator-start-options" hidden={!startChoicesVisible}>
              <div className="creator-start-choices">
                {START_CHOICES.map(({ id, title, detail, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={choice === id} disabled={loadingCard || importBusy} onClick={() => { if (choice === id) setShowStartChoices(false); else begin(id) }}>
                    <Icon size={21} aria-hidden="true" />
                    <span><strong>{title}</strong><small>{detail}</small></span>
                  </button>
                ))}
              </div>
              <div className="creator-actions">
                <button
                  type="button"
                  disabled={loadingCard || importBusy}
                  onClick={() => {
                    void (async () => {
                      const file = await pickFile({
                        accept: '.json,application/json',
                        title: 'Load Card',
                      })
                      if (file) void loadCard(file)
                    })()
                  }}
                >
                  Load Card
                </button>
                {hasDraft && !choice && <button type="button" onClick={() => begin('resume')}>Continue current draft</button>}
              </div>
            </div>
            {importMode && <div className="creator-import">
              <Suspense fallback={<p role="status">Loading import options…</p>}>
                <ScryfallImportSection key={importMode} creatorMode={importMode} cardImageUrl={imageUrl}
                  setCardImageUrl={setImageUrl} onEditableImported={() => onProgress({ ...progress, step: 1, reached: 1 })} />
              </Suspense>
            </div>}
            {(choice === 'loaded' || choice === 'resume' || choice === 'scratch') &&
              <p role="status">{choice === 'scratch' ? 'Blank card selected.' : 'Your draft is ready.'}</p>}
            {startError && <p role="alert">{startError}</p>}
          </>}
          {step > 0 && (step !== FINAL_STEP || editorGroup) && (
            <div className="creator-style-workspace">
              {!editorGroup && editorMenu}
              {editorGroup === 'frame' &&
                <SidebarRight inspectorSegment="look" creatorSections={['layout']} onCreatorLayoutChanged={() => onProgress({ ...progress, reached: Math.min(reached, 1) })} />}
              {styleIdentityGroup && <SidebarRight key={editorGroup} inspectorSegment="look"
                creatorSections={['identity']} creatorIdentityGroup={styleIdentityGroup} />}
              {editorGroup === 'frame-options' && <SidebarRight inspectorSegment="look" creatorSections={['frame-options']} />}
              {(editorGroup === 'panels' || editorGroup === 'watermark' || editorGroup === 'reference') &&
                <SidebarRight key={editorGroup} inspectorSegment="look" creatorSections={['panels']}
                  creatorPanelGroup={editorGroup === 'panels' ? 'fills' : editorGroup} />}
              {(editorGroup === 'core' || editorGroup === 'type') &&
                <SidebarLeft key={editorGroup} inspectorSegment="content" creatorSections={[editorGroup]} />}
              {(editorGroup === 'rules' || editorGroup === 'flavor') &&
                <SidebarLeft key={editorGroup} inspectorSegment="content" creatorSections={['text']} creatorTextGroup={editorGroup} />}
              {editorGroup === 'collector' && <SidebarLeft inspectorSegment="details" creatorSections={['collector']} />}
              {(editorGroup === 'upload' || editorGroup === 'position' || editorGroup === 'land-art') &&
                <SidebarLeft key={editorGroup} inspectorSegment="content" creatorSections={['art']} creatorArtGroup={editorGroup} />}
              {editorGroup === 'settings' && <SidebarRight inspectorSegment="details" creatorSections={['settings']} />}
              {editorGroup === 'more' && <StudioMoreMenu inline onOpenSave={onSave} onOpenPrint={onPrint} />}
              {step === 2 && needsName && !editorGroup && <p className="creator-hint">Enter a card name to continue.</p>}
            </div>
          )}
          {step === FINAL_STEP && !editorGroup && <>
            <div className="creator-finish-actions">
              <button type="button" className="creator-primary" onClick={onSave}>Save Card</button>
              <small>Keep an editable PipMint card file.</small>
              <button type="button" onClick={onExport}>Download PNG or PDF</button>
              <small>Save a print-sized card with or without bleed.</small>
              <button type="button" onClick={onPrint}>Print</button>
              <small>Arrange fronts and backs on a print sheet.</small>
              <button type="button" onClick={onAdvanced}>Open in Advanced Mode</button>
              <small>Continue editing in the full Studio.</small>
            </div>
            <div className="creator-style-workspace">{editorMenu}</div>
          </>}
        </main>
        <div className="creator-preview" aria-label="Live card preview">
          <StudioCanvas creatorPreview onRequestSegment={() => {}} onRequestImport={() => {}} />
        </div>
        <footer className="creator-footer">
          {editorGroup ? (
            <button type="button" className="creator-primary" onClick={finishEditorGroup}>Done</button>
          ) : <>
            {stepIndex > 0 && <button type="button" onClick={() => moveTo(activeSteps[stepIndex - 1])}><ChevronLeft size={17} />Back</button>}
            {step < FINAL_STEP && <button type="button" className="creator-primary" onClick={advance} disabled={!canContinue}>
              {step === 4 ? 'Review card' : 'Continue'}<ChevronRight size={17} />
            </button>}
          </>}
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
