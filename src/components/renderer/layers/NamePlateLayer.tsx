import { DEFAULT_PANEL_BOX_HEX } from '../../../authority/boxColorUiAuthority'
import { getTransformBadgeSeat, isTransformBadgeOnRight } from '../../../authority/pairedFaceRenderAuthority'
import { memo, useMemo } from 'react'
import { Layer, Shape } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  BEVEL_INSET,
  getPreModernLayoutVerticalShiftPx,
  getStandardLayoutGeometry,
  M15_PAINTED_FRAME_ACTIVE,
  STAGE_WIDTH,
} from '../../../authority/geometryAuthority'
import {
  getM15ProxyPanelShadowProps,
  proxyPanelsUseM15Style,
} from '../../../authority/m15ProxyPanelStyleAuthority'
import { isBattleLayout, isPreModernLayout } from '../../../authority/layoutTaxonomy'
import { landFullArtManaCircleKeyToBracketToken } from '../../../authority/landFullArtManaCircle'
import { buildModernDummyStageRects } from '../../../authority/modernDummyLayoutAuthority'
import {
  getPlaneswalkerModernV2ArtOuterRect,
  PW_MODERN_V2_PLATE_RADIUS_MULTIPLIER,
} from '../../../authority/planeswalkerModernV2LayoutAuthority'
import { resolveEffectiveNameplateShape } from '../../../authority/nameplateShapeAuthority'
import { resolveArtAlignedPlateOuterRect } from '../../../authority/plateArtAlignmentAuthority'
import {
  getActiveLayoutCapabilitiesFromState,
  getActiveLayoutRegionsFromState,
  layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import { createBoxPanelInnerFillStyle } from '../../../authority/boxPanelFillAuthority'
import { usePanelBackgroundImage } from '../../../hooks/usePanelBackgroundImage'
import { effectivePanelBackground } from '../../../authority/panelBackgroundAuthority'
import { drawBeveledFrameOnContext } from './frameBevelDrawing'

/** Module 2.2 — micro-shadow for printed edge (matches FrameLayer name plate). */
const FRAME_SHADOW_BLUR_FEATHER = 4
const FRAME_SHADOW_OPACITY = 0.4
const FRAME_SHADOW_OFFSET = { x: 1, y: 1 }

function darkenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) * (1 - amount))))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) * (1 - amount))))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) * (1 - amount))))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function lightenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) + (255 - parseInt(n.slice(0, 2), 16)) * amount)))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) + (255 - parseInt(n.slice(2, 4), 16)) * amount)))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) + (255 - parseInt(n.slice(4, 6), 16)) * amount)))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

/**
 * Raised name plate chrome — drawn above CrownLayer so Showcase crowns sit behind the bar
 * and above art / inner border / art-frame bevel (FrameLayer).
 */
function NamePlateLayer() {
  const layout = getStandardLayoutGeometry()
  const { nameX, nameY, nameW, nameH, artX, artW, barRadius } = layout

  const {
    cardTypeLine,
    colorIdentity,
    cardName,
    manaCost,
    autoColorEnabled,
    manualColorKey,
    manualColorHex1,
    manualColorHex2,
    manualColorHex3,
    manualColorHex4,
    manualColorHex5,
    manualColorCount,
    landFullArtManaCircleKey,
    currentLayout,
    activeLayout,
    nameBoxColor,
    nameBarShape,
    bezierPlateEnabled,
    nameBoxGradientEnabled,
    nameBoxGradientDirection,
    nameBoxGradientSaturation,
    nameBoxGradientReversed,
  } = useCardStore(
    (s) => ({
      cardTypeLine: s.cardData.typeLine,
      colorIdentity: s.cardData.colorIdentity,
      cardName: s.cardData.name,
      manaCost: s.cardData.manaCost,
      autoColorEnabled: s.autoColorEnabled,
      manualColorKey: s.manualColorKey,
      manualColorHex1: s.manualColorHex1,
      manualColorHex2: s.manualColorHex2,
      manualColorHex3: s.manualColorHex3,
      manualColorHex4: s.manualColorHex4,
      manualColorHex5: s.manualColorHex5,
      manualColorCount: s.manualColorCount,
      landFullArtManaCircleKey: s.cardData.landFullArtManaCircleKey,
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      nameBoxColor: s.cardData.nameBoxColor,
      nameBarShape: s.cardData.nameBarShape,
      bezierPlateEnabled: s.cardData.bezierPlateEnabled,
      nameBoxGradientEnabled: s.cardData.nameBoxGradientEnabled,
      nameBoxGradientDirection: s.cardData.nameBoxGradientDirection,
      nameBoxGradientSaturation: s.cardData.nameBoxGradientSaturation,
      nameBoxGradientReversed: s.cardData.nameBoxGradientReversed,
    }),
    shallow,
  )

  const transformSide = useCardStore((s) => s.cardData.pairedFace?.kind === 'transform' ? s.cardData.pairedFace.side : null)
  const transformStyle = useCardStore((s) => s.cardData.transformStyle)
  const panelBackgroundPreview = useCardStore((s) => s.panelBackgroundPreview)
  const panelFrostEnabled = useCardStore((s) => s.cardData.panelFrostEnabled)
  const panelFrostOpacity = useCardStore((s) => s.cardData.panelFrostOpacity)
  const effectiveNameBoxColor = useMemo(
    () => effectivePanelBackground('nameBoxColor', nameBoxColor, panelBackgroundPreview),
    [nameBoxColor, panelBackgroundPreview],
  )
  const nameBoxBgImage = usePanelBackgroundImage(effectiveNameBoxColor)

  const {
    supportsNamePlateBox,
    supportsModernDummyLayout,
    supportsPlaneswalkerModernV2Layout,
    supportsSagaClassChrome,
    useLandFullArtManaCircle,
  } = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })

  const preModernShiftY = isPreModernLayout(activeLayout) ? getPreModernLayoutVerticalShiftPx() : 0
  const nameYEff = nameY - preModernShiftY
  const identityManaCost = useLandFullArtManaCircle
    ? landFullArtManaCircleKeyToBracketToken(landFullArtManaCircleKey)
    : (manaCost ?? '')
  const identityPips = useLandFullArtManaCircle ? [] : colorIdentity
  const identityAutoColorEnabled = useLandFullArtManaCircle ? true : autoColorEnabled

  const landFullArtNameOuter = useMemo(() => {
    if (!useLandFullArtManaCircle) return null
    const inner = layoutRegionToStageRect(
      getActiveLayoutRegionsFromState({ currentLayout, cardData: { layout: activeLayout } }).nameBar,
    )
    return {
      x: inner.x - BEVEL_INSET,
      y: inner.y - BEVEL_INSET,
      w: inner.width + 2 * BEVEL_INSET,
      h: inner.height + 2 * BEVEL_INSET,
    }
  }, [useLandFullArtManaCircle, currentLayout, activeLayout])

  const contractRegions = getActiveLayoutRegionsFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })

  const contractNamePlate = useMemo(() => {
    if (!supportsModernDummyLayout && !supportsSagaClassChrome && !supportsPlaneswalkerModernV2Layout) return null
    const inner = layoutRegionToStageRect(contractRegions.nameBar)
    return {
      x: inner.x - BEVEL_INSET,
      y: inner.y - BEVEL_INSET,
      w: inner.width + 2 * BEVEL_INSET,
      h: inner.height + 2 * BEVEL_INSET,
    }
  }, [supportsModernDummyLayout, supportsSagaClassChrome, supportsPlaneswalkerModernV2Layout, contractRegions.nameBar])

  const modernV2ArtOuter = useMemo(() => {
    if (!supportsPlaneswalkerModernV2Layout) return null
    return getPlaneswalkerModernV2ArtOuterRect()
  }, [supportsPlaneswalkerModernV2Layout])

  const modernDummyArt = useMemo(() => {
    /** Battle uses Zendikar plate seats — do not stretch name to M15 art aperture. */
    if (!supportsModernDummyLayout || isBattleLayout(activeLayout)) return null
    return buildModernDummyStageRects().art
  }, [supportsModernDummyLayout, activeLayout])

  const plateBarRadius = supportsPlaneswalkerModernV2Layout
    ? Math.round(barRadius * PW_MODERN_V2_PLATE_RADIUS_MULTIPLIER)
    : barRadius
  const effectiveNameBarShape = resolveEffectiveNameplateShape(bezierPlateEnabled, nameBarShape)

  /** Visible column L/R for plate flats — Saga/Class use full name-bar width. */
  const artAperture = useMemo(() => {
    if (useLandFullArtManaCircle) return null
    /** Battle: Zendikar name seat is authoritative — do not stretch to art. */
    if (isBattleLayout(activeLayout)) return null
    if (supportsPlaneswalkerModernV2Layout && modernV2ArtOuter) {
      return { x: modernV2ArtOuter.x, width: modernV2ArtOuter.width }
    }
    if (supportsSagaClassChrome) {
      const nameInner = layoutRegionToStageRect(contractRegions.nameBar)
      return { x: nameInner.x, width: nameInner.width }
    }
    if (supportsModernDummyLayout && modernDummyArt) {
      return {
        x: modernDummyArt.x - BEVEL_INSET,
        width: modernDummyArt.width + 2 * BEVEL_INSET,
      }
    }
    const contractArt = layoutRegionToStageRect(contractRegions.art)
    if (activeLayout.variant === 'emblem' || contractArt.width >= STAGE_WIDTH - 2) {
      return { x: artX, width: artW }
    }
    return {
      x: contractArt.x - BEVEL_INSET,
      width: contractArt.width + 2 * BEVEL_INSET,
    }
  }, [
    useLandFullArtManaCircle,
    activeLayout,
    supportsPlaneswalkerModernV2Layout,
    modernV2ArtOuter,
    supportsSagaClassChrome,
    supportsModernDummyLayout,
    modernDummyArt,
    contractRegions.art,
    contractRegions.nameBar,
    artX,
    artW,
  ])

  const baseNameOuterY =
    contractNamePlate?.y ?? (useLandFullArtManaCircle && landFullArtNameOuter ? landFullArtNameOuter.y : nameYEff)
  const baseNameOuterH =
    contractNamePlate?.h ?? (useLandFullArtManaCircle && landFullArtNameOuter ? landFullArtNameOuter.h : nameH)
  const baseNameOuterX =
    contractNamePlate?.x ?? (useLandFullArtManaCircle && landFullArtNameOuter ? landFullArtNameOuter.x : nameX)
  const baseNameOuterW =
    contractNamePlate?.w ?? (useLandFullArtManaCircle && landFullArtNameOuter ? landFullArtNameOuter.w : nameW)

  const artAlignedNamePlate = useMemo(() => {
    if (!artAperture) return null
    return resolveArtAlignedPlateOuterRect({
      artX: artAperture.x,
      artW: artAperture.width,
      plateY: baseNameOuterY,
      plateH: baseNameOuterH,
      shape: effectiveNameBarShape,
      barRadius: plateBarRadius,
    })
  }, [artAperture, baseNameOuterY, baseNameOuterH, effectiveNameBarShape, plateBarRadius])

  const nameOuterX = artAlignedNamePlate?.x ?? baseNameOuterX
  const nameOuterY = artAlignedNamePlate?.y ?? baseNameOuterY
  const nameOuterW = artAlignedNamePlate?.width ?? baseNameOuterW
  const nameOuterH = artAlignedNamePlate?.height ?? baseNameOuterH

  const resolvedIdentity = useMemo(
    () =>
      resolveProceduralIdentity(
        cardTypeLine,
        identityPips,
        cardName,
        identityManaCost,
        identityAutoColorEnabled,
        manualColorKey,
        manualColorHex1,
        manualColorHex2,
        manualColorHex3,
        manualColorHex4,
        manualColorHex5,
        manualColorCount,
      ),
    [
      cardTypeLine,
      identityPips,
      cardName,
      identityManaCost,
      identityAutoColorEnabled,
      manualColorKey,
      manualColorHex1,
      manualColorHex2,
      manualColorHex3,
      manualColorHex4,
      manualColorHex5,
      manualColorCount,
    ],
  )

  const identityStroke = resolvedIdentity.stroke
  const outerStrokeColor = useMemo(() => darkenHex(identityStroke, 0.4), [identityStroke])
  const raisedBevelLight = useMemo(() => lightenHex(identityStroke, 0.78), [identityStroke])
  const raisedBevelDark = useMemo(() => darkenHex(identityStroke, 0.18), [identityStroke])
  const recessedBevelLight = useMemo(() => lightenHex(identityStroke, 0.55), [identityStroke])
  const recessedBevelDark = useMemo(() => darkenHex(identityStroke, 0.25), [identityStroke])
  const bevelColors = useMemo(
    () => ({
      raisedBevelLight,
      raisedBevelDark,
      recessedBevelLight,
      recessedBevelDark,
    }),
    [raisedBevelLight, raisedBevelDark, recessedBevelLight, recessedBevelDark],
  )

  const nameReversePlateSpan = useMemo(
    () =>
      effectiveNameBarShape === 'reverseBezierPlate' && artAperture
        ? {
            boxLeftStage: nameOuterX,
            artColumnLeftStage: artAlignedNamePlate?.flatX ?? artAperture.x,
            artColumnWidthStage: artAlignedNamePlate?.flatW ?? artAperture.width,
          }
        : undefined,
    [effectiveNameBarShape, nameOuterX, artAperture, artAlignedNamePlate],
  )

  const useM15PanelStyle = proxyPanelsUseM15Style(M15_PAINTED_FRAME_ACTIVE)
  const namePanelShadow = useM15PanelStyle
    ? getM15ProxyPanelShadowProps()
    : {
        shadowColor: '#000',
        shadowBlur: FRAME_SHADOW_BLUR_FEATHER,
        shadowOffset: FRAME_SHADOW_OFFSET,
        shadowOpacity: FRAME_SHADOW_OPACITY,
      }

  if (!supportsNamePlateBox) return null

  const badgeSeat = transformSide && getTransformBadgeSeat(
    layoutRegionToStageRect(contractRegions.nameBar), isTransformBadgeOnRight(transformStyle, transformSide),
    transformSide === 'front',
  )

  return (
    <Layer listening={false}>
      <Shape
        x={nameOuterX}
        y={nameOuterY}
        sceneFunc={(ctx, _shape) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          const emblem = activeLayout.variant === 'emblem'
          const defaultEmblemFill = emblem && effectiveNameBoxColor === DEFAULT_PANEL_BOX_HEX
          const inner = createBoxPanelInnerFillStyle(
            c,
            nameOuterW,
            nameOuterH,
            defaultEmblemFill ? '#302e36' : effectiveNameBoxColor,
            nameBoxGradientEnabled,
            nameBoxGradientDirection,
            nameBoxGradientSaturation,
            nameBoxGradientReversed,
            nameBoxBgImage,
            panelFrostEnabled && !defaultEmblemFill,
            panelFrostOpacity,
          )
          const drawBadgeCollar = () => {
            if (!badgeSeat) return
            const centerX = badgeSeat.x + badgeSeat.size / 2 - nameOuterX
            const centerY = badgeSeat.y + badgeSeat.size / 2 - nameOuterY
            c.beginPath()
            c.arc(centerX, centerY, badgeSeat.size / 2 + badgeSeat.collar, 0, Math.PI * 2)
            c.fillStyle = transformSide === 'front' ? raisedBevelLight : inner
            c.fill()
            c.lineWidth = Math.max(2, badgeSeat.collar * 0.55)
            c.strokeStyle = outerStrokeColor
            c.stroke()
          }
          const frontBadge = transformSide === 'front' && badgeSeat
          const traceBadgeCutout = frontBadge ? (extend = false) => {
            const centerX = frontBadge.x + frontBadge.size / 2 - nameOuterX
            const radius = frontBadge.size / 2 + frontBadge.collar
            const shoulder = centerX + radius * 0.68
            const controlX = centerX + radius * 1.56
            c.moveTo(shoulder, extend ? -16 : 0)
            if (extend) c.lineTo(shoulder, 0)
            c.quadraticCurveTo(controlX, nameOuterH / 2, shoulder, nameOuterH)
            if (extend) c.lineTo(shoulder, nameOuterH + 16)
          } : null
          if (traceBadgeCutout) {
            drawBadgeCollar()
            c.save()
            c.beginPath()
            traceBadgeCutout(true)
            c.lineTo(nameOuterW + 16, nameOuterH + 16)
            c.lineTo(nameOuterW + 16, -16)
            c.closePath()
            c.clip()
          }
          drawBeveledFrameOnContext(c, nameOuterW, nameOuterH, plateBarRadius, inner, 'raised', supportsPlaneswalkerModernV2Layout ? '#080808' : outerStrokeColor, bevelColors, {
            shape: effectiveNameBarShape,
            reversePlateSpan: nameReversePlateSpan,
            outerStrokeWidthPx: supportsPlaneswalkerModernV2Layout ? 10 : undefined,
          })
          if (emblem) {
            c.beginPath()
            c.roundRect(9, 8, nameOuterW - 18, nameOuterH - 16, 22)
            c.strokeStyle = '#c7c4cc'
            c.lineWidth = 7
            c.stroke()
          }
          if (traceBadgeCutout) {
            c.restore()
            c.beginPath()
            traceBadgeCutout()
            c.strokeStyle = outerStrokeColor
            c.lineWidth = 5
            c.stroke()
          }
          if (transformSide === 'reverse') drawBadgeCollar()
        }}
        listening={false}
        {...namePanelShadow}
      />
    </Layer>
  )
}

export default memo(NamePlateLayer)
