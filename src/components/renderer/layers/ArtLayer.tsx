import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import { Group, Image, Layer, Rect } from 'react-konva'
import type Konva from 'konva'
import { shallow } from 'zustand/shallow'
import { BLEED_PX } from '../../../authority/geometryAuthority'
import { clampArtPlacementOffsets } from '../../../authority/artPlacementAuthority'
import {
  getActiveLayoutCapabilitiesFromState,
  getActiveLayoutArtRectFromState,
  getActiveLayoutRegionsFromState,
  layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import { getPlaneswalkerModernV2ArtInnerRect } from '../../../authority/planeswalkerModernV2LayoutAuthority'
import { useKonvaPublicImage } from '../../../hooks/useKonvaPublicImage'
import { useCardStore } from '../../../store/useCardStore'
import {
  getBattleArtRect,
  getBattleInnerBorderCornerRadii,
} from '../../../authority/battleLayoutAuthority'
import { isBattleLayout, type LayoutId } from '../../../authority/layoutTaxonomy'
import { addBattleArtInnerClipPath } from './battleArtPath'
import { addPlaneswalkerModernV2ArtInnerClipPath } from './planeswalkerModernV2ArtPath'

type ArtDragSession = {
  pointerId: number
  startClientX: number
  startClientY: number
  originOffsetX: number
  originOffsetY: number
  /** Design-space units per client CSS pixel (accounts for stage scale + CSS zoom). */
  designPerClientX: number
  designPerClientY: number
}

/**
 * Art layer — image (drag/zoom) only.
 * Renders above TextureBorderLayer so artwork is visible in the art window; frame and text stack above.
 * Secondary name is drawn by SecondaryNameLayer (over art, under nameplate).
 *
 * Art reposition uses custom pointer-delta drag (not Konva `draggable`) so CSS preview
 * pan/zoom on StudioCanvas cannot snap the image origin under the cursor.
 *
 * Battle: art fills the Modern inner-border aperture (same radii); plates stay M15.
 */
function ArtLayer() {
  const {
    currentLayout,
    activeLayout,
    artImage,
    importedBorderlessPlaneswalkerArt,
    artZoom,
    artOffsetX,
    artOffsetY,
  } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      artImage: s.cardData.artImage,
      importedBorderlessPlaneswalkerArt: s.cardData.importedBorderlessPlaneswalkerArt,
      artZoom: s.cardData.artZoom,
      artOffsetX: s.cardData.artOffsetX,
      artOffsetY: s.cardData.artOffsetY,
    }),
    shallow,
  )
  const capabilities = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const modernV2Layout = capabilities.supportsPlaneswalkerModernV2Layout
  const battleLayout = isBattleLayout(activeLayout)
  const frame = { currentLayout, cardData: { layout: activeLayout } }
  const artR = modernV2Layout
    ? getPlaneswalkerModernV2ArtInnerRect()
    : getActiveLayoutArtRectFromState(frame)
  const emblem = activeLayout.variant === 'emblem'
  const seatImportedArt = importedBorderlessPlaneswalkerArt &&
    activeLayout.family === 'planeswalker' && activeLayout.variant === 'borderless'
  const artImg = useKonvaPublicImage(artImage)
  const available = seatImportedArt || emblem ? getActiveLayoutRegionsFromState(frame) : null
  const nameBar = available && layoutRegionToStageRect(available.nameBar)
  const typeY = available ? layoutRegionToStageRect(available.typeLine).y : 0
  const top = nameBar ? nameBar.y + nameBar.height : artR.y
  const artworkWidth = seatImportedArt && artImg
    ? Math.min(artR.width - BLEED_PX * 2, Math.max(1, typeY - top) * artImg.width / artImg.height)
    : artR.width
  const artInnerX = artR.x + (artR.width - artworkWidth) / 2
  const artInnerW = artworkWidth
  const artInnerH = seatImportedArt && artImg ? artworkWidth * artImg.height / artImg.width : artR.height
  const artInnerY = seatImportedArt && artImg ? typeY - artInnerH : artR.y
  const artCenterY = emblem && artImg
    ? top + artR.width * artImg.height / artImg.width / 2
    : artInnerY + artInnerH / 2
  const artEdgeColors = useMemo(() => {
    const fallback = ['#b6c3d0', '#9ba8b7']
    if (!seatImportedArt || !artImg) return fallback
    const tile = document.createElement('canvas')
    tile.width = 16
    tile.height = 2
    const ctx = tile.getContext('2d')
    if (!ctx) return fallback
    try {
      const edge = (y: number) => {
        ctx.drawImage(artImg, 0, y, artImg.width, 1, 0, 0, 16, 1)
        const rgba = ctx.getImageData(0, 0, 16, 1).data
        const corners = [0, 1, 2, 13, 14, 15]
        const rgb = [0, 1, 2].map((channel) => Math.round(
          corners.reduce((sum, column) => sum + rgba[column * 4 + channel], 0) / corners.length,
        ))
        return `rgb(${rgb.join(',')})`
      }
      return [edge(0), edge(artImg.height - 1)]
    } catch {
      return fallback
    }
  }, [seatImportedArt, artImg])
  const layerRef = useRef<Konva.Layer>(null)
  const artNodeRef = useRef<Konva.Image | null>(null)
  const artDragRef = useRef<ArtDragSession | null>(null)
  const setAsyncStatus = useCardStore((s) => s.setAsyncStatus)

  useEffect(() => {
    if (!artImage) return
    if (artImg) {
      setAsyncStatus('artUpload', 'success')
      const timer = window.setTimeout(() => setAsyncStatus('artUpload', 'idle'), 2000)
      requestAnimationFrame(() => {
        layerRef.current?.batchDraw()
      })
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [artImage, artImg, setAsyncStatus])

  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null)

  const applyArtZoom = useCallback(
    (nextZoom: number, commit: boolean) => {
      const state = useCardStore.getState()
      const zoom = Math.min(4, Math.max(1, nextZoom))
      if (!artImg) {
        state.setManualArtPlacement({ artZoom: zoom })
        if (commit) state.commitState()
        return
      }
      const clamped = clampArtPlacementOffsets({
        imageWidth: artImg.width,
        imageHeight: artImg.height,
        bounds: { x: artInnerX, y: artInnerY, width: artInnerW, height: artInnerH },
        artZoom: zoom,
        artOffsetX: state.cardData.artOffsetX ?? 0,
        artOffsetY: state.cardData.artOffsetY ?? 0,
        minZoom: 1,
      })
      state.setManualArtPlacement({
        artZoom: zoom,
        artOffsetX: clamped.artOffsetX,
        artOffsetY: clamped.artOffsetY,
      })
      if (commit) state.commitState()
    },
    [artImg, artInnerH, artInnerW, artInnerX, artInnerY],
  )

  useEffect(() => {
    const onStep = (event: Event) => {
      const direction = (event as CustomEvent<number>).detail
      const current = useCardStore.getState().cardData.artZoom ?? 1
      applyArtZoom(current + direction * 0.12, true)
    }
    window.addEventListener('umps-art-zoom-step', onStep)
    return () => window.removeEventListener('umps-art-zoom-step', onStep)
  }, [applyArtZoom])

  const baseScale = artInnerW / (artImg?.width ?? 1)
  const zoom = Math.max(1, artZoom ?? 1)
  const scale = baseScale * zoom
  const dispW = (artImg?.width ?? 0) * scale
  const dispH = (artImg?.height ?? 0) * scale
  const artInnerCx = artInnerX + artInnerW / 2
  const artInnerCy = artCenterY

  const syncNodeFromOffsets = useCallback(
    (ox: number, oy: number, nextZoom?: number) => {
      const node = artNodeRef.current
      if (!node || !artImg) return
      const z = Math.max(1, nextZoom ?? useCardStore.getState().cardData.artZoom ?? 1)
      const s = (artInnerW / artImg.width) * z
      const dw = artImg.width * s
      const dh = artImg.height * s
      node.scale({ x: s, y: s })
      node.position({
        x: artInnerCx + ox - dw / 2,
        y: artInnerCy + oy - dh / 2,
      })
      node.getLayer()?.batchDraw()
    },
    [artImg, artInnerCx, artInnerCy, artInnerW],
  )

  const beginArtDrag = useCallback(
    (e: Konva.KonvaEventObject<PointerEvent>) => {
      const evt = e.evt
      if (typeof evt.button === 'number' && evt.button !== 0) return
      if (!artImg) return
      const stage = e.target.getStage()
      if (!stage?.content) return

      // Own the gesture — do not bubble into Stage canvas-pan.
      e.cancelBubble = true
      evt.preventDefault?.()
      evt.stopPropagation?.()

      const rect = stage.content.getBoundingClientRect()
      const cssScaleX = rect.width / (stage.content.clientWidth || 1) || 1
      const cssScaleY = rect.height / (stage.content.clientHeight || 1) || 1
      const stageScaleX = stage.scaleX() || 1
      const stageScaleY = stage.scaleY() || 1
      const state = useCardStore.getState().cardData

      artDragRef.current = {
        pointerId: evt.pointerId,
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        originOffsetX: state.artOffsetX ?? 0,
        originOffsetY: state.artOffsetY ?? 0,
        designPerClientX: 1 / (cssScaleX * stageScaleX),
        designPerClientY: 1 / (cssScaleY * stageScaleY),
      }

      try {
        stage.content.setPointerCapture?.(evt.pointerId)
      } catch {
        /* older browsers */
      }
    },
    [artImg],
  )

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = artDragRef.current
      if (!drag || drag.pointerId !== e.pointerId || !artImg) return
      e.preventDefault()

      const nextX = drag.originOffsetX + (e.clientX - drag.startClientX) * drag.designPerClientX
      const nextY = drag.originOffsetY + (e.clientY - drag.startClientY) * drag.designPerClientY
      const clamped = clampArtPlacementOffsets({
        imageWidth: artImg.width,
        imageHeight: artImg.height,
        bounds: { x: artInnerX, y: artInnerY, width: artInnerW, height: artInnerH },
        artZoom: Math.max(1, useCardStore.getState().cardData.artZoom ?? 1),
        artOffsetX: nextX,
        artOffsetY: nextY,
        minZoom: 1,
      })
      syncNodeFromOffsets(clamped.artOffsetX, clamped.artOffsetY)
      useCardStore.getState().setManualArtPlacement({
        artOffsetX: clamped.artOffsetX,
        artOffsetY: clamped.artOffsetY,
      })
    }

    const onUp = (e: PointerEvent) => {
      const drag = artDragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      artDragRef.current = null
      useCardStore.getState().commitState()
    }

    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [artImg, artInnerH, artInnerW, artInnerX, artInnerY, syncNodeFromOffsets])

  const battleArt = battleLayout ? getBattleArtRect() : null
  const battleArtRadii = battleLayout ? [...getBattleInnerBorderCornerRadii()] : null

  return (
    <Layer ref={layerRef} listening={true}>
      {battleLayout && battleArt && battleArtRadii ? (
        <Rect
          listening={false}
          x={battleArt.x}
          y={battleArt.y}
          width={battleArt.width}
          height={battleArt.height}
          cornerRadius={battleArtRadii}
          fill="#161616"
          shadowEnabled={true}
          shadowColor="#000000"
          shadowBlur={36}
          shadowOffset={{ x: 14, y: 18 }}
          shadowOpacity={0.8}
        />
      ) : null}
      {seatImportedArt && artImg && (
        <Rect
          x={artR.x} y={artR.y} width={artR.width} height={artR.height} listening={false}
          fillLinearGradientStartPoint={{ x: 0, y: 0 }}
          fillLinearGradientEndPoint={{ x: 0, y: artR.height }}
          fillLinearGradientColorStops={[0, artEdgeColors[0], 0.55, artEdgeColors[1], 1, '#333841']}
        />
      )}
      {emblem && (
        <Rect {...artR} listening={false} cornerRadius={[24, 24, 14, 14]}
          fillLinearGradientStartPoint={{ x: 0, y: 0 }}
          fillLinearGradientEndPoint={{ x: artR.width, y: artR.height }}
          fillLinearGradientColorStops={[0, '#292632', 0.72, '#6a6477', 1, '#383443']} />
      )}
      {artImg && (
        <Group
          {...(modernV2Layout
            ? {
                clipFunc: (ctx) => {
                  const c = ctx as unknown as CanvasRenderingContext2D
                  addPlaneswalkerModernV2ArtInnerClipPath(c, artInnerX, artInnerY, artInnerW, artInnerH)
                  c.clip()
                },
              }
            : battleLayout
              ? {
                  clipFunc: (ctx) => {
                    const c = ctx as unknown as CanvasRenderingContext2D
                    c.beginPath()
                    addBattleArtInnerClipPath(c)
                    c.clip()
                  },
                }
              : emblem ? {
                  clipFunc: (context) => {
                    const canvas = context as unknown as CanvasRenderingContext2D
                    canvas.beginPath()
                    canvas.roundRect(artInnerX, artInnerY, artInnerW, Math.max(1, typeY - artInnerY + 10), [22, 22, 54, 54])
                    canvas.clip()
                  },
                } : {
                  clipX: artInnerX,
                  clipY: artInnerY,
                  clipWidth: artInnerW,
                  clipHeight: artInnerH,
                })}
          listening={true}
          onWheel={(e) => {
            // Ctrl/Meta+wheel belongs to StudioCanvas preview zoom.
            if (e.evt.ctrlKey || e.evt.metaKey) return
            e.evt.preventDefault()
            e.cancelBubble = true
            const current = useCardStore.getState().cardData.artZoom ?? 1
            const step = e.evt.deltaY > 0 ? -0.08 : 0.08
            applyArtZoom(current + step, false)
            const win = window as unknown as { __artZoomCommit?: ReturnType<typeof setTimeout> }
            if (win.__artZoomCommit) clearTimeout(win.__artZoomCommit)
            win.__artZoomCommit = setTimeout(() => {
              useCardStore.getState().commitState()
            }, 250)
          }}
          onTouchStart={(e) => {
            const dist = touchSpan(e.evt.touches)
            if (dist <= 0) return
            pinchRef.current = { distance: dist, zoom: useCardStore.getState().cardData.artZoom ?? 1 }
            e.cancelBubble = true
          }}
          onTouchMove={(e) => {
            const pinch = pinchRef.current
            const dist = touchSpan(e.evt.touches)
            if (!pinch || dist <= 0) return
            e.evt.preventDefault()
            e.cancelBubble = true
            applyArtZoom(pinch.zoom * (dist / pinch.distance), false)
          }}
          onTouchEnd={(e) => {
            if (!pinchRef.current || e.evt.touches.length >= 2) return
            pinchRef.current = null
            useCardStore.getState().commitState()
          }}
        >
          <Image
            ref={(node) => {
              artNodeRef.current = node
            }}
            name="art-placement"
            image={artImg}
            imageSmoothingEnabled={true}
            scaleX={scale}
            scaleY={scale}
            x={artInnerCx + (artOffsetX ?? 0) - dispW / 2}
            y={artInnerCy + (artOffsetY ?? 0) - dispH / 2}
            draggable={false}
            onPointerDown={beginArtDrag}
          />
        </Group>
      )}
      {/* Battle art pinline + drop shadow are drawn in FrameLayer (above this layer). */}
    </Layer>
  )
}

function touchSpan(touches: TouchList): number {
  if (touches.length < 2) return 0
  const a = touches[0]
  const b = touches[1]
  if (!a || !b) return 0
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}

/** Phone art-zoom buttons. The stage stays mounted and applies the same clamp as the mouse wheel. */
export function requestArtZoomStep(direction: 1 | -1) {
  window.dispatchEvent(new CustomEvent('umps-art-zoom-step', { detail: direction }))
}

export default memo(ArtLayer)
