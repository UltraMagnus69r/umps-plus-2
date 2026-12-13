import { DEFAULT_PANEL_BOX_HEX } from '../../../authority/boxColorUiAuthority'
import { addPlaneswalkerModernV2ArtInnerClipPath } from './planeswalkerModernV2ArtPath'
import { memo, useMemo } from 'react'
import { Layer, Rect, Shape } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  BEVEL_INSET,
  getPreModernLayoutVerticalShiftPx,
  getStandardLayoutGeometry,
  M15_PAINTED_FRAME_ACTIVE,
  STAGE_WIDTH,
} from '../../../authority/geometryAuthority'
import { resolveArtAlignedPlateOuterRect } from '../../../authority/plateArtAlignmentAuthority'
import {
  getM15ProxyPanelShadowProps,
  proxyPanelsUseM15Style,
} from '../../../authority/m15ProxyPanelStyleAuthority'
import {
  isBattleLayout,
  isBorderlessArtTreatmentLayout,
  isSpaceGothicLayout,
  isStaticPngFrameLayout,
  isPreModernLayout,
  isStandardModernBorderlessLayout,
} from '../../../authority/layoutTaxonomy'
import { landFullArtManaCircleKeyToBracketToken } from '../../../authority/landFullArtManaCircle'
import {
  getBattleArtRect,
  getBattleInnerBorderCornerRadii,
  getBattleRulesRect,
} from '../../../authority/battleLayoutAuthority'
import { buildModernDummyStageRects, getModernDummyTextBoxOuterRect } from '../../../authority/modernDummyLayoutAuthority'
import {
  getPlaneswalkerModernV2ArtOuterRect,
  getPlaneswalkerModernV2TextBoxOuterRect,
  getPlaneswalkerModernV2UnifiedChromeOuterRect,
  PW_MODERN_V2_ART_BOW_DEPTH_PX,
  PW_MODERN_V2_ART_FRAME_CORNER_RADIUS_PX,
  PW_MODERN_V2_UNIFIED_BORDER_CORNER_RADIUS_PX,
  PW_MODERN_V2_UNIFIED_BORDER_ENABLED,
  PW_MODERN_V2_PLATE_RADIUS_MULTIPLIER,
  PW_MODERN_V2_RULES_BOX_BOTTOM_BOW_DEPTH_PX,
  PW_MODERN_V2_RULES_BOX_BOTTOM_CORNER_RADIUS_PX,
  PW_MODERN_V2_RULES_BOX_CORNER_RADIUS_PX,
} from '../../../authority/planeswalkerModernV2LayoutAuthority'
import { resolveEffectiveNameplateShape } from '../../../authority/nameplateShapeAuthority'
import { getPreModernTextBoxOuterRect } from '../../../authority/preModernTextBoxAuthority'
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
import { FRAME_BOX_OUTER_STROKE_PX } from './frameBoxPath'
import { addPlaneswalkerModernV2RulesPanelPath } from './planeswalkerModernV2RulesPanelPath'

/** Module 2.2 — micro-shadow for printed edge (2–4 px). */
const FRAME_SHADOW_BLUR = 3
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
 * Layer 3 — Frame.
 * Art, type, rules bevels. Name plate is NamePlateLayer (above CrownLayer).
 * P/T chrome is in PowerToughnessOverlayLayer (z-index above Surface FX / text / set symbol).
 */
function FrameLayer() {
  const layout = getStandardLayoutGeometry()
  const {
    artX,
    artY,
    artW,
    artH,
    typeX,
    typeY,
    typeW,
    typeH,
    rulesX,
    rulesY,
    rulesW,
    rulesH,
    barRadius,
  } = layout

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
    artImage,
    currentLayout,
    activeLayout,
    rulesTextBoxColor,
    typeLineBoxColor,
    typeBarShape,
    bezierPlateEnabled,
    typeLineBoxGradientEnabled,
    typeLineBoxGradientDirection,
    typeLineBoxGradientSaturation,
    typeLineBoxGradientReversed,
    rulesTextBoxGradientEnabled,
    rulesTextBoxGradientDirection,
    rulesTextBoxGradientSaturation,
    rulesTextBoxGradientReversed,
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
      artImage: s.cardData.artImage,
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      rulesTextBoxColor: s.cardData.rulesTextBoxColor,
      typeLineBoxColor: s.cardData.typeLineBoxColor,
      typeBarShape: s.cardData.typeBarShape,
      bezierPlateEnabled: s.cardData.bezierPlateEnabled,
      typeLineBoxGradientEnabled: s.cardData.typeLineBoxGradientEnabled,
      typeLineBoxGradientDirection: s.cardData.typeLineBoxGradientDirection,
      typeLineBoxGradientSaturation: s.cardData.typeLineBoxGradientSaturation,
      typeLineBoxGradientReversed: s.cardData.typeLineBoxGradientReversed,
      rulesTextBoxGradientEnabled: s.cardData.rulesTextBoxGradientEnabled,
      rulesTextBoxGradientDirection: s.cardData.rulesTextBoxGradientDirection,
      rulesTextBoxGradientSaturation: s.cardData.rulesTextBoxGradientSaturation,
      rulesTextBoxGradientReversed: s.cardData.rulesTextBoxGradientReversed,
    }),
    shallow,
  )
  const panelBackgroundPreview = useCardStore((s) => s.panelBackgroundPreview)
  const panelFrostEnabled = useCardStore((s) => s.cardData.panelFrostEnabled)
  const panelFrostOpacity = useCardStore((s) => s.cardData.panelFrostOpacity)
  const effectiveTypeLineBoxColor = useMemo(
    () => effectivePanelBackground('typeLineBoxColor', typeLineBoxColor, panelBackgroundPreview),
    [typeLineBoxColor, panelBackgroundPreview],
  )
  const effectiveRulesTextBoxColor = useMemo(
    () => effectivePanelBackground('rulesTextBoxColor', rulesTextBoxColor, panelBackgroundPreview),
    [rulesTextBoxColor, panelBackgroundPreview],
  )
  const typeLineBoxBgImage = usePanelBackgroundImage(effectiveTypeLineBoxColor)
  const rulesBoxBgImage = usePanelBackgroundImage(effectiveRulesTextBoxColor)
  const {
    supportsRulesTextBoxTexture,
    supportsTypeLineBox,
    supportsRulesTextBoxFrame,
    supportsPreModernFaceLayout,
    supportsPreModernTextBoxFrame,
    supportsModernDummyLayout,
    supportsPlaneswalkerModernV2Layout,
    supportsSagaClassChrome,
    useLandFullArtManaCircle,
  } = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const innerBorderEnabled = useCardStore((s) => s.cardData.innerBorderEnabled)
  const rulesOpacity = useCardStore((s) => s.cardData.rulesPanelTransparent ? s.cardData.rulesPanelOpacity / 100 : 1)
  const useContractArtChrome = supportsModernDummyLayout || supportsPreModernFaceLayout || supportsSagaClassChrome
  const planeswalkerBorderless = activeLayout.family === 'planeswalker' && activeLayout.variant === 'borderless'
  const borderlessLike = isBorderlessArtTreatmentLayout(activeLayout)
  const staticPngFrame = isStaticPngFrameLayout(activeLayout)
  /** Space Gothic: full-card art under chrome — no inset grey Modern art window. */
  const spaceGothicFullCardArt = isSpaceGothicLayout(activeLayout)
  /** Battle art = inner-border aperture; skip M15 art-window bevel (plates stay M15). */
  const battleInnerBorderArt = isBattleLayout(activeLayout)
  const preModernShiftY = isPreModernLayout(activeLayout) ? getPreModernLayoutVerticalShiftPx() : 0
  const artYEff = artY - preModernShiftY
  const typeYEff = typeY - preModernShiftY
  const rulesYEff = rulesY - preModernShiftY
  const identityManaCost = useLandFullArtManaCircle
    ? landFullArtManaCircleKeyToBracketToken(landFullArtManaCircleKey)
    : (manaCost ?? '')
  const identityPips = useLandFullArtManaCircle ? [] : colorIdentity
  const identityAutoColorEnabled = useLandFullArtManaCircle ? true : autoColorEnabled

  const contractRegions = getActiveLayoutRegionsFromState({ currentLayout, cardData: { layout: activeLayout } })
  /** PKMN static PNG: empty grey fills the measured art hole. Space Gothic uses full-card art (no hole fill). */
  const staticPngArtRect =
    staticPngFrame && !spaceGothicFullCardArt ? layoutRegionToStageRect(contractRegions.art) : null

  const plateOuterFromInner = useMemo(
    () => (inner: { x: number; y: number; width: number; height: number }) => ({
      x: inner.x - BEVEL_INSET,
      y: inner.y - BEVEL_INSET,
      w: inner.width + 2 * BEVEL_INSET,
      h: inner.height + 2 * BEVEL_INSET,
    }),
    [],
  )

  const contractTypePlate = useMemo(() => {
    if (!supportsModernDummyLayout && !supportsSagaClassChrome &&
      !supportsPlaneswalkerModernV2Layout && !planeswalkerBorderless) return null
    return plateOuterFromInner(layoutRegionToStageRect(contractRegions.typeLine))
  }, [supportsModernDummyLayout, supportsSagaClassChrome, supportsPlaneswalkerModernV2Layout,
    planeswalkerBorderless, contractRegions.typeLine, plateOuterFromInner])

  const contractArtFrame = useMemo(() => {
    if (!useContractArtChrome) return null
    const inner = isStandardModernBorderlessLayout(activeLayout)
      ? buildModernDummyStageRects().art
      : layoutRegionToStageRect(contractRegions.art)
    return {
      x: inner.x - BEVEL_INSET,
      y: inner.y - BEVEL_INSET,
      width: inner.width + 2 * BEVEL_INSET,
      height: inner.height + 2 * BEVEL_INSET,
    }
  }, [useContractArtChrome, contractRegions.art, activeLayout])

  const modernV2ArtOuter = useMemo(() => {
    if (!supportsPlaneswalkerModernV2Layout) return null
    return getPlaneswalkerModernV2ArtOuterRect()
  }, [supportsPlaneswalkerModernV2Layout])

  const artFrameX = modernV2ArtOuter?.x ?? contractArtFrame?.x ?? artX
  const artFrameY = modernV2ArtOuter?.y ?? contractArtFrame?.y ?? artYEff
  const artFrameW = modernV2ArtOuter?.width ?? contractArtFrame?.width ?? artW
  const artFrameH = modernV2ArtOuter?.height ?? contractArtFrame?.height ?? artH
  const artFrameOuterStrokePx =
    supportsPreModernFaceLayout || supportsModernDummyLayout || supportsSagaClassChrome
      ? FRAME_BOX_OUTER_STROKE_PX * 2
      : FRAME_BOX_OUTER_STROKE_PX

  const plateBarRadius = supportsPlaneswalkerModernV2Layout
    ? Math.round(barRadius * PW_MODERN_V2_PLATE_RADIUS_MULTIPLIER)
    : barRadius
  const effectiveTypeBarShape = resolveEffectiveNameplateShape(bezierPlateEnabled, typeBarShape)
  const rulesBoxCornerRadius = supportsPlaneswalkerModernV2Layout ? PW_MODERN_V2_RULES_BOX_CORNER_RADIUS_PX : 0

  /**
   * Visible art-window L/R for plate flat-span alignment.
   * Saga/Class: align flats to the *full content* column (parchment L → art R),
   * not the tall art hole alone — name/type bars span the whole face.
   */
  const artAperture = useMemo(() => {
    if (staticPngFrame || useLandFullArtManaCircle) return null
    /** Battle: Zendikar plate seats are authoritative — do not stretch to art aperture. */
    if (battleInnerBorderArt) return null
    if (supportsPlaneswalkerModernV2Layout && modernV2ArtOuter) {
      return { x: modernV2ArtOuter.x, width: modernV2ArtOuter.width }
    }
    if (supportsSagaClassChrome) {
      const nameInner = layoutRegionToStageRect(contractRegions.nameBar)
      return { x: nameInner.x, width: nameInner.width }
    }
    if (activeLayout.variant === 'extended-art') {
      const art = buildModernDummyStageRects().art
      return { x: art.x - BEVEL_INSET, width: art.width + 2 * BEVEL_INSET }
    }
    if (contractArtFrame) {
      return { x: contractArtFrame.x, width: contractArtFrame.width }
    }
    const contractArt = layoutRegionToStageRect(contractRegions.art)
    if (activeLayout.variant === 'emblem') return null
    if (contractArt.width >= STAGE_WIDTH - 2) {
      return { x: artX, width: artW }
    }
    return {
      x: contractArt.x - BEVEL_INSET,
      width: contractArt.width + 2 * BEVEL_INSET,
    }
  }, [
    staticPngFrame,
    useLandFullArtManaCircle,
    battleInnerBorderArt,
    supportsPlaneswalkerModernV2Layout,
    modernV2ArtOuter,
    supportsSagaClassChrome,
    contractArtFrame,
    activeLayout.variant,
    contractRegions.art,
    contractRegions.nameBar,
    artX,
    artW,
  ])

  const emblemType = activeLayout.variant === 'emblem' ? layoutRegionToStageRect(contractRegions.typeLine) : null
  const baseTypeOuterX = contractTypePlate?.x ?? typeX
  const baseTypeOuterY = contractTypePlate?.y ?? typeYEff
  const baseTypeOuterW = contractTypePlate?.w ?? typeW
  const baseTypeOuterH = contractTypePlate?.h ?? typeH

  const artAlignedTypePlate = useMemo(() => {
    if (!artAperture || !supportsTypeLineBox) return null
    return resolveArtAlignedPlateOuterRect({
      artX: artAperture.x,
      artW: artAperture.width,
      plateY: baseTypeOuterY,
      plateH: baseTypeOuterH,
      shape: effectiveTypeBarShape,
      barRadius: plateBarRadius,
    })
  }, [
    artAperture,
    supportsTypeLineBox,
    baseTypeOuterY,
    baseTypeOuterH,
    effectiveTypeBarShape,
    plateBarRadius,
  ])

  const typeOuterX = artAlignedTypePlate?.x ?? baseTypeOuterX
  const typeOuterY = artAlignedTypePlate?.y ?? baseTypeOuterY
  const typeOuterW = artAlignedTypePlate?.width ?? baseTypeOuterW
  const typeOuterH = artAlignedTypePlate?.height ?? baseTypeOuterH

  /** Saga Creature (and any saga-chrome layout with a rules frame) seats from the contract. */
  const contractRulesBox = useMemo(() => {
    if (!supportsRulesTextBoxFrame || !(supportsSagaClassChrome || planeswalkerBorderless)) return null
    return layoutRegionToStageRect(contractRegions.rulesText)
  }, [supportsRulesTextBoxFrame, supportsSagaClassChrome, planeswalkerBorderless, contractRegions.rulesText])

  const rulesBoxX = contractRulesBox?.x ?? rulesX
  const rulesBoxY = contractRulesBox?.y ?? rulesYEff
  const rulesBoxW = contractRulesBox?.width ?? rulesW
  const rulesBoxH = contractRulesBox?.height ?? rulesH

  const preModernTextBoxFrame = useMemo(() => {
    if (!supportsPreModernTextBoxFrame) return null
    if (supportsPlaneswalkerModernV2Layout) return getPlaneswalkerModernV2TextBoxOuterRect()
    /** Battle: Zendikar rules seat (outer = inner + bevel), not portrait M15 text box. */
    if (battleInnerBorderArt) {
      const inner = getBattleRulesRect()
      return {
        x: inner.x - BEVEL_INSET,
        y: inner.y - BEVEL_INSET,
        width: inner.width + 2 * BEVEL_INSET,
        height: inner.height + 2 * BEVEL_INSET,
      }
    }
    return supportsModernDummyLayout ? getModernDummyTextBoxOuterRect() : getPreModernTextBoxOuterRect()
  }, [
    supportsPreModernTextBoxFrame,
    supportsModernDummyLayout,
    supportsPlaneswalkerModernV2Layout,
    battleInnerBorderArt,
  ])

  const modernV2RulesOuter = useMemo(() => {
    if (!supportsPlaneswalkerModernV2Layout) return null
    return getPlaneswalkerModernV2TextBoxOuterRect()
  }, [supportsPlaneswalkerModernV2Layout])

  const modernV2UnifiedChrome = useMemo(() => {
    if (!supportsPlaneswalkerModernV2Layout) return null
    return getPlaneswalkerModernV2UnifiedChromeOuterRect()
  }, [supportsPlaneswalkerModernV2Layout])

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
      useLandFullArtManaCircle,
      landFullArtManaCircleKey,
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

  const typeReversePlateSpan = useMemo(
    () =>
      effectiveTypeBarShape === 'reverseBezierPlate' && artAperture
        ? {
            boxLeftStage: typeOuterX,
            artColumnLeftStage: artAlignedTypePlate?.flatX ?? artAperture.x,
            artColumnWidthStage: artAlignedTypePlate?.flatW ?? artAperture.width,
          }
        : undefined,
    [effectiveTypeBarShape, typeOuterX, artAperture, artAlignedTypePlate],
  )

  /**
   * UMPS adjustment (doc 04, group G): generated Name Plate / Type Line Bar panels
   * use the M15-style drop shadow while the M15 painted frame is OFF (the default
   * proxy look). Falls back to the plain micro-shadow when the M15 frame is active.
   */
  const useM15PanelStyle = proxyPanelsUseM15Style(M15_PAINTED_FRAME_ACTIVE)
  const typePanelShadow = useM15PanelStyle
    ? getM15ProxyPanelShadowProps()
    : {
        shadowColor: '#000',
        shadowBlur: FRAME_SHADOW_BLUR,
        shadowOffset: FRAME_SHADOW_OFFSET,
        shadowOpacity: FRAME_SHADOW_OPACITY,
      }

  const battleArtChrome = battleInnerBorderArt
    ? { rect: getBattleArtRect(), radii: [...getBattleInnerBorderCornerRadii()] }
    : null

  return (
    <Layer listening={false}>
      {/* Battle: light grey art pinline + drop shadow above ArtLayer (plates stay below name/type). */}
      {battleArtChrome ? (
        <Rect
          listening={false}
          x={battleArtChrome.rect.x}
          y={battleArtChrome.rect.y}
          width={battleArtChrome.rect.width}
          height={battleArtChrome.rect.height}
          cornerRadius={battleArtChrome.radii}
          fillEnabled={false}
          stroke="#e8e8e8"
          strokeWidth={4}
          shadowEnabled={true}
          shadowColor="#000000"
          shadowBlur={32}
          shadowOffset={{ x: 12, y: 16 }}
          shadowOpacity={0.85}
        />
      ) : null}
      {/* PKMN: empty grey fills the art hole only. Space Gothic: no inset art window (full-card under chrome). */}
      {staticPngFrame && !spaceGothicFullCardArt && !artImage && staticPngArtRect && (
        <Rect
          listening={false}
          x={staticPngArtRect.x}
          y={staticPngArtRect.y}
          width={staticPngArtRect.width}
          height={staticPngArtRect.height}
          fill="#bfbfbf"
        />
      )}
      {!borderlessLike && !staticPngFrame && !battleInnerBorderArt && activeLayout.variant !== 'helper-card' && activeLayout.variant !== 'emblem' && (
        <Shape
          x={artFrameX}
          y={artFrameY}
          sceneFunc={(ctx, _shape) =>
            drawBeveledFrameOnContext(
              ctx as unknown as CanvasRenderingContext2D,
              artFrameW,
              artFrameH,
              supportsPlaneswalkerModernV2Layout ? PW_MODERN_V2_ART_FRAME_CORNER_RADIUS_PX : 0,
              artImage ? 'transparent' : '#bfbfbf',
              'recessed',
              outerStrokeColor,
              bevelColors,
              {
                outerStrokeWidthPx: artFrameOuterStrokePx,
                fillOnly: supportsPlaneswalkerModernV2Layout,
                bowedHorizontal: supportsPlaneswalkerModernV2Layout
                  ? {
                      cornerR: PW_MODERN_V2_ART_FRAME_CORNER_RADIUS_PX,
                      bowDepth: PW_MODERN_V2_ART_BOW_DEPTH_PX,
                      bowVertical: true,
                    }
                  : undefined,
              },
            )
          }
          listening={false}
        />
      )}
      {supportsPlaneswalkerModernV2Layout && innerBorderEnabled && (
        <Shape listening={false} sceneFunc={(context) => {
          if (!modernV2RulesOuter) return
          const c = context as unknown as CanvasRenderingContext2D
          const { x, y, width } = artAperture
            ? { ...artAperture, y: artFrameY } : { x: artFrameX, y: artFrameY, width: artFrameW }
          const bottom = modernV2RulesOuter.y + modernV2RulesOuter.height
          const left = x - 16
          const right = x + width + 16
          const rail = c.createLinearGradient(left, 0, right, 0)
          rail.addColorStop(0, '#69636a')
          rail.addColorStop(0.55, '#a8a3a4')
          rail.addColorStop(1, '#78747a')
          c.beginPath()
          c.moveTo(left + 26, y - 65)
          c.quadraticCurveTo(left, y - 65, left, y - 36)
          c.bezierCurveTo(left - 18, y + artFrameH * 0.35, left - 18, bottom - 250, left + 14, bottom - 46)
          c.quadraticCurveTo(left + 22, bottom - 9, left + 110, bottom)
          c.bezierCurveTo(left + width * 0.38, bottom + 31, right - 97, bottom + 25, right - 22, bottom - 12)
          c.quadraticCurveTo(right, bottom - 24, right, bottom - 65)
          c.bezierCurveTo(right + 18, bottom - 250, right + 18, y + artFrameH * 0.35, right, y - 36)
          c.quadraticCurveTo(right, y - 65, right - 26, y - 65)
          c.closePath()
          c.strokeStyle = '#2b282c'
          c.lineWidth = 21
          c.stroke()
          c.strokeStyle = rail
          c.lineWidth = 12
          c.stroke()
        }} />
      )}
      {supportsPlaneswalkerModernV2Layout && (
        <Shape listening={false} sceneFunc={(context) => {
          const c = context as unknown as CanvasRenderingContext2D
          c.beginPath()
          addPlaneswalkerModernV2ArtInnerClipPath(c, artFrameX + BEVEL_INSET, artFrameY + BEVEL_INSET,
            artFrameW - 2 * BEVEL_INSET, artFrameH - 2 * BEVEL_INSET)
          c.lineJoin = 'round'
          c.strokeStyle = '#35343a'
          c.lineWidth = 32
          c.stroke()
          c.strokeStyle = '#9c9695'
          c.lineWidth = 19
          c.stroke()
          c.strokeStyle = '#141316'
          c.lineWidth = 8
          c.stroke()
        }} />
      )}
      {/* Battle type plate is BattleTypePlateLayer (above rules parchment). */}
      {supportsTypeLineBox && emblemType && (
        <Rect {...emblemType} listening={false} cornerRadius={25}
          fill={effectiveTypeLineBoxColor === DEFAULT_PANEL_BOX_HEX ? '#c4c8d6' : effectiveTypeLineBoxColor}
          stroke="#2c2734" strokeWidth={10} />
      )}
      {supportsTypeLineBox && !battleInnerBorderArt && !emblemType && (
        <Shape
          x={typeOuterX}
          y={typeOuterY}
          sceneFunc={(ctx, _shape) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            const inner = createBoxPanelInnerFillStyle(
              c,
              typeOuterW,
              typeOuterH,
              effectiveTypeLineBoxColor,
              typeLineBoxGradientEnabled,
              typeLineBoxGradientDirection,
              typeLineBoxGradientSaturation,
              typeLineBoxGradientReversed,
              typeLineBoxBgImage,
              panelFrostEnabled,
              panelFrostOpacity,
            )
            drawBeveledFrameOnContext(c, typeOuterW, typeOuterH, plateBarRadius, inner, 'raised', supportsPlaneswalkerModernV2Layout ? '#080808' : outerStrokeColor, bevelColors, {
              shape: effectiveTypeBarShape,
              reversePlateSpan: typeReversePlateSpan,
              outerStrokeWidthPx: supportsPlaneswalkerModernV2Layout ? 10 : undefined,
            })
          }}
          listening={false}
          {...typePanelShadow}
        />
      )}
      {supportsRulesTextBoxFrame && !planeswalkerBorderless && activeLayout.variant !== 'emblem' && (
        <Shape
          x={rulesBoxX}
          y={rulesBoxY}
          sceneFunc={(ctx, _shape) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            const inner = supportsRulesTextBoxTexture || rulesOpacity === 0
              ? 'rgba(0,0,0,0)'
              : createBoxPanelInnerFillStyle(
                  c,
                  rulesBoxW,
                  rulesBoxH,
                  effectiveRulesTextBoxColor,
                  rulesTextBoxGradientEnabled,
                  rulesTextBoxGradientDirection,
                  rulesTextBoxGradientSaturation,
                  rulesTextBoxGradientReversed,
                  rulesBoxBgImage,
                  panelFrostEnabled,
                  panelFrostOpacity,
                )
            drawBeveledFrameOnContext(c, rulesBoxW, rulesBoxH, 0, inner, 'recessed', outerStrokeColor, bevelColors, { fillOpacity: rulesOpacity })
          }}
          listening={false}
        />
      )}
      {modernV2RulesOuter ? (
        <Shape
          x={modernV2RulesOuter.x}
          y={modernV2RulesOuter.y}
          sceneFunc={(ctx, _shape) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            const panelW = modernV2RulesOuter.width - 2 * BEVEL_INSET
            const panelH = modernV2RulesOuter.height - 2 * BEVEL_INSET
            const inner = supportsRulesTextBoxTexture || rulesOpacity === 0
              ? 'rgba(0,0,0,0)'
              : createBoxPanelInnerFillStyle(
                  c,
                  panelW,
                  panelH,
                  effectiveRulesTextBoxColor,
                  rulesTextBoxGradientEnabled,
                  rulesTextBoxGradientDirection,
                  rulesTextBoxGradientSaturation,
                  rulesTextBoxGradientReversed,
                  rulesBoxBgImage,
                  panelFrostEnabled,
                  panelFrostOpacity,
                )
            c.beginPath()
            addPlaneswalkerModernV2RulesPanelPath(
              c,
              BEVEL_INSET,
              BEVEL_INSET,
              panelW,
              panelH,
              PW_MODERN_V2_RULES_BOX_BOTTOM_BOW_DEPTH_PX,
              false,
              PW_MODERN_V2_RULES_BOX_BOTTOM_CORNER_RADIUS_PX,
            )
            c.save()
            c.globalAlpha *= rulesOpacity
            c.fillStyle = inner
            c.fill()
            c.restore()
          }}
          listening={false}
        />
      ) : null}
      {preModernTextBoxFrame && !supportsPlaneswalkerModernV2Layout ? (
        <Shape
          x={preModernTextBoxFrame.x}
          y={preModernTextBoxFrame.y}
          sceneFunc={(ctx, _shape) =>
            drawBeveledFrameOnContext(
              ctx as unknown as CanvasRenderingContext2D,
              preModernTextBoxFrame.width,
              preModernTextBoxFrame.height,
              rulesBoxCornerRadius,
              'rgba(0,0,0,0)',
              'recessed',
              outerStrokeColor,
              bevelColors,
              { outerStrokeWidthPx: FRAME_BOX_OUTER_STROKE_PX * 2 },
            )
          }
          listening={false}
        />
      ) : null}
      {modernV2UnifiedChrome && PW_MODERN_V2_UNIFIED_BORDER_ENABLED ? (
        <Shape
          x={modernV2UnifiedChrome.x}
          y={modernV2UnifiedChrome.y}
          sceneFunc={(ctx, _shape) =>
            drawBeveledFrameOnContext(
              ctx as unknown as CanvasRenderingContext2D,
              modernV2UnifiedChrome.width,
              modernV2UnifiedChrome.height,
              PW_MODERN_V2_UNIFIED_BORDER_CORNER_RADIUS_PX,
              'rgba(0,0,0,0)',
              'recessed',
              outerStrokeColor,
              bevelColors,
              { outerStrokeWidthPx: FRAME_BOX_OUTER_STROKE_PX * 2 },
            )
          }
          listening={false}
        />
      ) : null}
    </Layer>
  )
}

export default memo(FrameLayer)
