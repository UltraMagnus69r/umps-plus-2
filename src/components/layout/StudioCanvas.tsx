import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CloudDownload, Crop, Minus, Plus, RefreshCw, RotateCcw } from 'lucide-react'
import { WORKING_PREVIEW_FOCUS_ID } from '../../data/layoutConstants'
import {
  isCardEffectivelyEmptyForGuidance,
} from '../../authority/guidanceAuthority'
import { resetStudioFlowToStart } from '../../authority/studioFlowAuthority'
import { isBattleLayout } from '../../authority/layoutTaxonomy'
import { useStudioPreviewShowBleed } from '../../hooks/useStudioPreviewShowBleed'
import { useCardStore } from '../../store/useCardStore'
import type { InspectorSegment } from '../../hooks/useInspectorSegment'
import CardPreviewSelectionShell from './CardPreviewSelectionShell'

const TIP_KEY = 'umps-studio-onboarding-tip-v1'
/** Proxy Printer “Default back” — classic print back (not Magic bleed). */
const CARD_BACK_SRC = '/assets/print/card-back.png'

const FLIP_HALF_DURATION_MS = 200

const PREVIEW_ZOOM_MIN = 0.55
const PREVIEW_ZOOM_MAX = 2.4
const PREVIEW_ZOOM_STEP = 0.12

type Props = {
  onRequestSegment: (segment: InspectorSegment) => void
  onRequestImport: () => void
  creatorPreview?: boolean
}

type PanState = { x: number; y: number }

function clampPreviewZoom(z: number) {
  return Math.min(PREVIEW_ZOOM_MAX, Math.max(PREVIEW_ZOOM_MIN, z))
}

function StudioCanvas({ onRequestSegment, onRequestImport, creatorPreview = false }: Props) {
  const showEmpty = useCardStore((s) => {
    const cd = s.cardData
    return isCardEffectivelyEmptyForGuidance({
      name: String(cd.name ?? ''),
      typeLine: String(cd.typeLine ?? ''),
      manaCost: String(cd.manaCost ?? ''),
      cardText: String(cd.cardText ?? ''),
      flavorText: String(cd.flavorText ?? ''),
      power: String(cd.power ?? ''),
      toughness: String(cd.toughness ?? ''),
      artImage: String(cd.artImage ?? ''),
      clonedCardImage: String(cd.clonedCardImage ?? ''),
    })
  })
  const resetCard = useCardStore((s) => s.resetCard)
  const [combinedPreviewUrl, setCombinedPreviewUrl] = useState<string | null>(null)
  const [combinedPreviewError, setCombinedPreviewError] = useState('')
  const combinedPreviewRequest = useRef(0)
  useEffect(() => () => {
    if (combinedPreviewUrl) URL.revokeObjectURL(combinedPreviewUrl)
  }, [combinedPreviewUrl])
  useEffect(() => () => { combinedPreviewRequest.current += 1 }, [])
  const openCombinedPreview = async () => {
    const request = ++combinedPreviewRequest.current
    setCombinedPreviewError('')
    try {
      const { exportPairedFaces } = await import('../../services/pairedFaceExportService')
      const state = useCardStore.getState()
      const pair = await exportPairedFaces({ ...state, exportPngIncludeBleed: false })
      if (pair && request === combinedPreviewRequest.current) setCombinedPreviewUrl(URL.createObjectURL(pair.front))
    } catch {
      if (request === combinedPreviewRequest.current) setCombinedPreviewError('The combined preview could not be rendered.')
    }
  }
  const pairedFace = useCardStore((s) => s.cardData.pairedFace)
  const editsSpellHalves = pairedFace?.kind === 'split' || pairedFace?.kind === 'aftermath'
  const editOtherLabel = pairedFace?.side === 'front'
    ? editsSpellHalves ? 'Edit second half' : 'Edit reverse'
    : editsSpellHalves ? 'Edit first half' : 'Edit front'
  const setPairedFaceKind = useCardStore((s) => s.setPairedFaceKind)
  const editOtherFace = useCardStore((s) => s.editOtherFace)
  const printBackImage = useCardStore((s) => s.cardData.printBackImage)
  const battleBack = useCardStore((s) => isBattleLayout(s.cardData.layout))
  const flipBackSrc = printBackImage || CARD_BACK_SRC
  const [studioPreviewShowBleed, setStudioPreviewShowBleed] = useStudioPreviewShowBleed()
  const [showTip, setShowTip] = useState(false)
  const [settleKey, setSettleKey] = useState(0)
  const [pan, setPan] = useState<PanState>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [flipped, setFlipped] = useState(false)
  const [isFlipping, setIsFlipping] = useState(false)
  const flipSurfaceRef = useRef<HTMLDivElement | null>(null)
  const flipAnimationRef = useRef<Animation | null>(null)
  /** Match flip-back image to the live Konva face box at every zoom. */
  const [faceBoxPx, setFaceBoxPx] = useState<{ width: number; height: number } | null>(null)
  const panSurfaceRef = useRef<HTMLDivElement | null>(null)
  const panDragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)
  const pinchRef = useRef<{
    startDist: number
    originZoom: number
  } | null>(null)

  useEffect(() => {
    try {
      if (localStorage.getItem(TIP_KEY) !== '1') setShowTip(true)
    } catch {
      setShowTip(true)
    }
  }, [])

  useEffect(() => {
    setSettleKey((k) => k + 1)
    setPan({ x: 0, y: 0 })
    setZoom(1)
    setFlipped(false)
    setIsFlipping(false)
    return () => {
      const animation = flipAnimationRef.current
      flipAnimationRef.current = null
      animation?.cancel()
    }
  }, [showEmpty])

  useEffect(() => {
    const root = panSurfaceRef.current
    if (!root) return
    const face = root.querySelector<HTMLElement>('[data-studio-card-face]')
    if (!face) return
    const sync = () => {
      const width = Math.round(face.offsetWidth)
      const height = Math.round(face.offsetHeight)
      if (width < 1 || height < 1) return
      setFaceBoxPx((prev) =>
        prev && prev.width === width && prev.height === height ? prev : { width, height },
      )
    }
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(face)
    return () => ro.disconnect()
  }, [settleKey, showEmpty, flipped, zoom])

  const flipCard = useCallback(async () => {
    if (flipAnimationRef.current) return
    const surface = flipSurfaceRef.current
    if (!surface?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlipped((value) => !value)
      return
    }

    const axis = faceBoxPx && faceBoxPx.width > faceBoxPx.height ? 'X' : 'Y'
    const angle = flipped ? -90 : 90
    const transform = (degrees: number) => `perspective(1400px) rotate${axis}(${degrees}deg)`
    let animation = surface.animate(
      [{ transform: transform(0) }, { transform: transform(angle) }],
      { duration: FLIP_HALF_DURATION_MS, easing: 'ease-in', fill: 'forwards' },
    )
    flipAnimationRef.current = animation
    setIsFlipping(true)

    try {
      await animation.finished
      if (flipAnimationRef.current !== animation) return
      // Swap faces at the edge without putting the Konva canvas in a preserve-3d context.
      flushSync(() => setFlipped((value) => !value))
      if (flipAnimationRef.current !== animation) return

      const reveal = surface.animate(
        [{ transform: transform(-angle) }, { transform: transform(0) }],
        { duration: FLIP_HALF_DURATION_MS, easing: 'ease-out', fill: 'both' },
      )
      animation.cancel()
      animation = reveal
      flipAnimationRef.current = reveal
      await reveal.finished
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
    } finally {
      if (flipAnimationRef.current === animation) {
        flipAnimationRef.current = null
        animation.cancel()
        setIsFlipping(false)
      }
    }
  }, [faceBoxPx, flipped])

  const dismissTip = useCallback(() => {
    setShowTip(false)
    try {
      localStorage.setItem(TIP_KEY, '1')
    } catch {
      /* private mode */
    }
  }, [])

  const bumpZoom = useCallback((delta: number) => {
    setZoom((z) => clampPreviewZoom(z + delta))
  }, [])

  const endPan = useCallback(() => {
    panDragRef.current = null
  }, [])

  const beginPan = useCallback(
    (clientX: number, clientY: number, pointerId: number, target: Element | null) => {
      if (flipped || flipAnimationRef.current) return
      if (target?.closest?.('[data-no-canvas-pan]')) return
      panDragRef.current = {
        pointerId,
        startX: clientX,
        startY: clientY,
        originX: pan.x,
        originY: pan.y,
      }
    },
    [flipped, pan.x, pan.y],
  )

  const onPanPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return
      const target = e.target as Element
      // Konva art placement uses the canvas; don't steal those drags.
      if (target instanceof HTMLCanvasElement) return
      beginPan(e.clientX, e.clientY, e.pointerId, target)
    },
    [beginPan],
  )

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = panDragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      setPan({
        x: drag.originX + (e.clientX - drag.startX),
        y: drag.originY + (e.clientY - drag.startY),
      })
    }
    const onUp = (e: PointerEvent) => {
      const drag = panDragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      endPan()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [endPan])

  useEffect(() => {
    const onCanvasPanStart = (ev: Event) => {
      const detail = (ev as CustomEvent<{ clientX: number; clientY: number; pointerId: number }>).detail
      if (!detail) return
      beginPan(detail.clientX, detail.clientY, detail.pointerId, panSurfaceRef.current)
    }
    window.addEventListener('umps-canvas-pan-start', onCanvasPanStart)
    return () => window.removeEventListener('umps-canvas-pan-start', onCanvasPanStart)
  }, [beginPan])

  useEffect(() => {
    const el = panSurfaceRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      const delta = e.deltaY > 0 ? -PREVIEW_ZOOM_STEP : PREVIEW_ZOOM_STEP
      setZoom((z) => clampPreviewZoom(z + delta))
    }

    const touchDist = (a: Touch, b: Touch) => {
      const dx = a.clientX - b.clientX
      const dy = a.clientY - b.clientY
      return Math.hypot(dx, dy)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        pinchRef.current = null
        return
      }
      pinchRef.current = {
        startDist: touchDist(e.touches[0], e.touches[1]),
        originZoom: zoom,
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      const pinch = pinchRef.current
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const dist = touchDist(e.touches[0], e.touches[1])
      if (pinch.startDist < 8) return
      setZoom(clampPreviewZoom(pinch.originZoom * (dist / pinch.startDist)))
    }
    const onTouchEnd = () => {
      pinchRef.current = null
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [zoom])

  const startBlank = useCallback(() => {
    resetCard()
    // Full new-document reset: Content + pill 1 Start, collapsed menus (no drill).
    resetStudioFlowToStart()
    onRequestSegment('content')
  }, [onRequestSegment, resetCard])

  return (
    <main className="studio-canvas-stage flex min-h-0 min-w-0 flex-1 flex-col" data-phone-surface="card">
      {showTip && !creatorPreview ? (
        <div className="studio-onboarding-tip" role="status" data-no-canvas-pan>
          <div className="font-semibold text-[var(--text-primary)]">Studio flow</div>
          <p className="mt-0.5">
            Start with <strong>Look → Frame</strong>, then fill <strong>Content</strong>, finish in{' '}
            <strong>Collector</strong> / <strong>Settings</strong>, and <strong>Download</strong>.
          </p>
          <button
            type="button"
            className="mt-2 text-[0.75rem] font-semibold text-[var(--accent-ink)] underline-offset-2 hover:underline"
            onClick={dismissTip}
          >
            Got it
          </button>
        </div>
      ) : null}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div
          id={WORKING_PREVIEW_FOCUS_ID}
          tabIndex={-1}
          ref={panSurfaceRef}
          className="studio-canvas-pan-surface flex min-h-0 flex-1 items-center justify-center overflow-hidden p-ui4 outline-none sm:p-ui6"
          onPointerDown={onPanPointerDown}
          style={{ cursor: flipped ? 'default' : 'grab' }}
        >
          {/*
            Keep Konva OUT of preserve-3d / backface-visibility — those collapse the canvas
            into a blank gray pane after flip in Chromium. Front stays in normal flow; back overlays.
          */}
          {/*
            Settle animation must NOT share a transform with pan/zoom — CSS
            animation-fill-mode:both would override the inline translate/scale.
          */}
          <div key={settleKey} className="studio-card-settle relative h-full w-full min-h-0">
            <div
              className="relative h-full w-full min-h-0 will-change-transform"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
            >
              <div
                ref={flipSurfaceRef}
                className="relative h-full w-full min-h-0"
                style={{ pointerEvents: isFlipping ? 'none' : undefined }}
              >
                <div
                  className={`relative h-full w-full min-h-0${flipped ? ' studio-card-front--hidden' : ''}`}
                  aria-hidden={flipped}
                >
                  <CardPreviewSelectionShell hideInlineGuidance />
                </div>
                <div
                  className={`studio-card-back-overlay${flipped ? '' : ' invisible'}`}
                  aria-hidden={!flipped}
                >
                  <img
                    src={flipBackSrc}
                    alt="Card back"
                    className={`studio-card-back-img${battleBack ? ' studio-card-back-img--battle' : ''}`}
                    draggable={false}
                    style={
                      faceBoxPx
                        ? {
                            width: battleBack ? faceBoxPx.height : faceBoxPx.width,
                            height: battleBack ? faceBoxPx.width : faceBoxPx.height,
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className="studio-canvas-chrome shrink-0 border-t border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--surface-raised)_88%,transparent)] px-4 py-3"
          data-no-canvas-pan
        >
          <div className="studio-canvas-chrome__row mx-auto flex w-full max-w-[56rem] flex-nowrap items-center justify-center gap-2 overflow-x-auto sm:justify-between">
            <div className="flex shrink-0 flex-nowrap items-center justify-center gap-2">
              {creatorPreview ? null : showEmpty ? (
                <>
                  <p className="shrink-0 whitespace-nowrap text-center text-[0.8125rem] font-medium tracking-[-0.01em] text-[var(--text-secondary)] sm:text-left">
                    Start a proxy
                  </p>
                  <button
                    type="button"
                    className="studio-empty-cta studio-empty-cta--primary"
                    onClick={() => {
                      onRequestSegment('content')
                      onRequestImport()
                    }}
                  >
                    <CloudDownload className="h-4 w-4" />
                    Import
                  </button>
                  <button type="button" className="studio-empty-cta" onClick={startBlank}>
                    <Plus className="h-4 w-4" />
                    New Card
                  </button>
                </>
              ) : (
                <span className="whitespace-nowrap text-[0.75rem] text-[var(--text-tertiary)]">
                  Pan · pinch / Ctrl+scroll zoom · drag art to reposition
                </span>
              )}
            </div>
            <div className="flex shrink-0 flex-nowrap items-center justify-center gap-2">
              {!creatorPreview && <button
                type="button"
                className="studio-empty-cta studio-empty-cta--danger"
                onClick={startBlank}
                aria-label="Reset Card"
                title="Reset card — same as New Card"
              >
                <RefreshCw className="h-4 w-4" />
                RESET CARD
              </button>}
              <div
                className="studio-preview-zoom"
                role="group"
                aria-label="Preview zoom"
              >
                <button
                  type="button"
                  className="studio-preview-zoom__btn"
                  aria-label="Zoom out"
                  title="Zoom out"
                  disabled={zoom <= PREVIEW_ZOOM_MIN + 0.001}
                  onClick={() => bumpZoom(-PREVIEW_ZOOM_STEP)}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="studio-preview-zoom__value" aria-live="polite">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  className="studio-preview-zoom__btn"
                  aria-label="Zoom in"
                  title="Zoom in"
                  disabled={zoom >= PREVIEW_ZOOM_MAX - 0.001}
                  onClick={() => bumpZoom(PREVIEW_ZOOM_STEP)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                className={[
                  'studio-empty-cta studio-empty-cta--show-bleed',
                  studioPreviewShowBleed ? 'studio-empty-cta--pressed' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setStudioPreviewShowBleed((v) => !v)}
                aria-pressed={studioPreviewShowBleed}
                aria-label={
                  studioPreviewShowBleed
                    ? 'Hide bleed: full stage visible. Activate to clip preview to trim.'
                    : 'Show bleed: preview clipped to trim. Activate to show full bleed.'
                }
                title={
                  studioPreviewShowBleed
                    ? 'Hide bleed — preview includes bleed margin (export unchanged)'
                    : 'Show bleed — preview clipped to trim (export unchanged)'
                }
              >
                <Crop className="h-4 w-4" aria-hidden />
                <span className="studio-empty-cta__label">
                  {studioPreviewShowBleed ? 'Hide bleed' : 'Show bleed'}
                </span>
              </button>
              <button
                type="button"
                className="studio-empty-cta studio-empty-cta--flip"
                onClick={pairedFace ? editOtherFace : flipCard}
                aria-disabled={isFlipping}
                aria-pressed={pairedFace ? pairedFace.side === 'reverse' : flipped}
                aria-label={pairedFace
                  ? editOtherLabel
                  : flipped ? 'Show card front' : 'Show card back'}
                title={pairedFace ? 'Switch editable face' : flipped ? 'Show front' : printBackImage ? 'Flip to card back' : 'Flip to default card back'}
              >
                <RotateCcw className="h-4 w-4" />
                {pairedFace ? editOtherLabel : flipped ? 'Show front' : 'Flip card'}
              </button>
              <select
                aria-label="Card face format"
                className="studio-empty-cta"
                value={pairedFace?.kind ?? ''}
                onChange={(event) => {
                  const kind = event.target.value
                  if (kind === 'transform' || kind === 'modal' || kind === 'split' || kind === 'aftermath') {
                    setFlipped(false)
                    setPairedFaceKind(kind)
                  }
                }}
              >
                <option value="" disabled={!!pairedFace}>Add reverse face</option>
                <option value="transform">Transform</option>
                <option value="modal">Modal double-faced</option>
                <option value="split">Split spell</option>
                <option value="aftermath">Aftermath spell</option>
              </select>
              {(pairedFace?.kind === 'split' || pairedFace?.kind === 'aftermath') && (
                <button type="button" className="studio-empty-cta" onClick={() => void openCombinedPreview()}>
                  Preview both halves
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {combinedPreviewError && <p role="alert">{combinedPreviewError}</p>}
      {combinedPreviewUrl && (
        <div role="dialog" aria-modal="true" aria-label="Combined spell preview" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/70 p-4">
          <button type="button" className="studio-empty-cta" onClick={() => setCombinedPreviewUrl(null)}>Close preview</button>
          <img src={combinedPreviewUrl} alt="Both spell halves on one card" className="max-h-[82vh] max-w-full object-contain" />
        </div>
      )}
    </main>
  )
}

export default memo(StudioCanvas)
