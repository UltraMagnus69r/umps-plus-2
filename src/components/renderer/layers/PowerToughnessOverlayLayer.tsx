import { memo, useCallback, useMemo, useRef } from 'react'
import { Group, Layer, Shape, Text } from 'react-konva'
import type Konva from 'konva'
import { shallow } from 'zustand/shallow'
import {
  BEVEL_INSET,
  getProxyPtBoxDisplayRect,
  getStandardLayoutGeometry,
  reverseBezierPlatePathInLocalRect,
} from '../../../authority/geometryAuthority'
import { PRE_MODERN_PT_BOX_CORNER_RADIUS_PX } from '../../../authority/preModernTextBoxAuthority'
import {
  layoutPtSlashCenteredText,
  type PtGlyphInkMetrics,
} from '../../../authority/ptTextLayoutAuthority'
import { buildCanvasFont } from '../../../data/fontCatalog'
import {
  getActiveLayoutCapabilitiesFromState,
  getActiveLayoutRegionsFromState,
  layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import { useEffectiveTypographyFontKey } from '../../../hooks/useEffectiveTypographyFontKey'
import {
  resolveTypographyFontFace,
  resolveTypographyInkColor,
  typographyPtToStagePx,
  TYPO_PT_BOX_REF_PX,
} from '../../../authority/typographyAuthority'
import { getBattleDefenseRect } from '../../../authority/battleLayoutAuthority'
import { isBattleLayout, isPkmnLayout, isSpaceGothicLayout, type LayoutId } from '../../../authority/layoutTaxonomy'
import { landFullArtManaCircleKeyToBracketToken } from '../../../authority/landFullArtManaCircle'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'
import { createBoxPanelInnerFillStyle, resolveReadableInkOnBoxPanel } from '../../../authority/boxPanelFillAuthority'
import { usePanelBackgroundImage } from '../../../hooks/usePanelBackgroundImage'
import { effectivePanelBackground } from '../../../authority/panelBackgroundAuthority'
import { resolveEffectiveNameplateShape } from '../../../authority/nameplateShapeAuthority'
import { addFrameBoxPlateContourPath, FRAME_BOX_OUTER_STROKE_PX, type PlateContourPathOptions } from './frameBoxPath'
import { drawBeveledFrameOnContext } from './frameBevelDrawing'

const FRAME_SHADOW_BLUR_FEATHER = 4
const FRAME_SHADOW_OPACITY = 0.4
const FRAME_SHADOW_OFFSET = { x: 1, y: 1 }
const SECONDARY_STYLE_TEXT_FILL_LIGHT = '#fff'
const SECONDARY_STYLE_TEXT_FILL_DARK = '#111'
const SECONDARY_STYLE_STROKE_WIDTH = 2
const SECONDARY_STYLE_SHADOW_BLUR = 4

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
 * P/T box body + numeric text + outer pinline — rendered after SetSymbolLayer so nothing in the face stack covers it
 * (Rules Text Box Surface FX, watermark, land panel, rules text, set symbol all sit below).
 */
function PowerToughnessOverlayLayer() {
  const layout = getStandardLayoutGeometry()
  const {
    ptX,
    ptY,
    ptW,
    ptH,
    barRadius,
    ptInnerX,
    ptInnerY,
    ptInnerW,
    ptInnerH,
    artW,
    typeW,
    rulesX,
    rulesW,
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
    showPowerToughness,
    cardPower,
    cardToughness,
    battleDefense,
    secondaryNameLightText,
    ptTypography,
    fontsLoaded,
    currentLayout,
    activeLayout,
    landFullArtManaCircleKey,
    ptBoxColor,
    ptBoxGradientEnabled,
    ptBoxGradientDirection,
    ptBoxGradientSaturation,
    ptBoxGradientReversed,
    ptBarShape,
    bezierPlateEnabled,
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
      showPowerToughness: s.cardData.showPowerToughness,
      cardPower: s.cardData.power,
      cardToughness: s.cardData.toughness,
      battleDefense: s.cardData.battleDefense,
      secondaryNameLightText: s.cardData.secondaryNameLightText,
      ptTypography: s.cardData.ptTypography,
      fontsLoaded: s.fontsLoaded,
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      landFullArtManaCircleKey: s.cardData.landFullArtManaCircleKey,
      ptBoxColor: s.cardData.ptBoxColor,
      ptBoxGradientEnabled: s.cardData.ptBoxGradientEnabled,
      ptBoxGradientDirection: s.cardData.ptBoxGradientDirection,
      ptBoxGradientSaturation: s.cardData.ptBoxGradientSaturation,
      ptBoxGradientReversed: s.cardData.ptBoxGradientReversed,
      ptBarShape: s.cardData.ptBarShape,
      bezierPlateEnabled: s.cardData.bezierPlateEnabled,
    }),
    shallow,
  )
  const panelBackgroundPreview = useCardStore((s) => s.panelBackgroundPreview)
  const panelFrostEnabled = useCardStore((s) => s.cardData.panelFrostEnabled)
  const panelFrostOpacity = useCardStore((s) => s.cardData.panelFrostOpacity)
  const effectivePtBoxColor = useMemo(
    () => effectivePanelBackground('ptBoxColor', ptBoxColor, panelBackgroundPreview),
    [ptBoxColor, panelBackgroundPreview],
  )
  const ptBoxBgImage = usePanelBackgroundImage(effectivePtBoxColor)

  const ptInkOnPanel = useMemo(
    () =>
      resolveTypographyInkColor(
        ptTypography,
        resolveReadableInkOnBoxPanel(
          effectivePtBoxColor,
          undefined,
          ptBoxGradientEnabled,
          ptBoxGradientDirection,
          ptBoxGradientSaturation,
        ),
      ),
    [
      effectivePtBoxColor,
      ptTypography,
      ptBoxGradientEnabled,
      ptBoxGradientDirection,
      ptBoxGradientSaturation,
    ],
  )

  const {
    supportsPowerToughnessBox,
    supportsModernDummyLayout,
    supportsFloatingTextTreatment,
    supportsPreModernFaceLayout,
    useLandFullArtManaCircle,
  } = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const standardFullArt = supportsFloatingTextTreatment
  const identityManaCost = useLandFullArtManaCircle
    ? landFullArtManaCircleKeyToBracketToken(landFullArtManaCircleKey)
    : (manaCost ?? '')
  const identityPips = useLandFullArtManaCircle ? [] : colorIdentity
  const identityAutoColorEnabled = useLandFullArtManaCircle ? true : autoColorEnabled
  const stationThreshold = useCardStore((s) => s.cardData.stationThreshold)
  const stationArtifact = activeLayout.variant === 'station-artifact' && Boolean(stationThreshold)
  const battleLayout = isBattleLayout(activeLayout)
  /**
   * Battle defense star is not the P/T box toggle — Content → Defense always drives the star.
   * (Battle hides "Show Power/Toughness Box", so gating on showPowerToughness hid the badge.)
   */
  const showBattleDefenseStar = battleLayout && supportsPowerToughnessBox
  const showPowerToughnessEffective =
    (showPowerToughness && supportsPowerToughnessBox && !stationArtifact) || showBattleDefenseStar
  const pkmnPtSplit = isPkmnLayout(activeLayout)
  /** Space Gothic P/T pocket is cream chrome already — ink only (slash-centered), no raised plate. */
  const spaceGothicPtInk = isSpaceGothicLayout(activeLayout)

  const activeRegions = getActiveLayoutRegionsFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  /** Battle: seat from Zendikar measure directly (avoid portrait-normalized contract drift). */
  const lowerRightRect = battleLayout
    ? getBattleDefenseRect()
    : activeRegions.lowerRight
      ? layoutRegionToStageRect(activeRegions.lowerRight.rect)
      : null
  /**
   * Standard / Pre-Modern raised P/T: square-ish rounded chrome (not reverse-Bezier lozenge),
   * transparent fill with border only — seat comes from contract lowerRight.
   */
  const preModernRaisedPtChrome = Boolean(
    supportsPreModernFaceLayout && supportsPowerToughnessBox && !battleLayout,
  )

  /** Battle defense badge stays compact at Zendikar BR — no reverse-Bezier span across rules. */
  const effectivePtBarShape = battleLayout || preModernRaisedPtChrome
    ? 'rounded'
    : resolveEffectiveNameplateShape(bezierPlateEnabled, ptBarShape)

  /** Shift P/T left when reverse Bezier: flat top/bottom right ends at rules box right edge. */
  const ptXEff = useMemo(() => {
    if (lowerRightRect || effectivePtBarShape !== 'reverseBezierPlate') return ptX
    const scaledArtW = (artW * ptW) / Math.max(1, typeW)
    return Math.round(rulesX + rulesW - scaledArtW)
  }, [lowerRightRect, effectivePtBarShape, ptX, artW, ptW, typeW, rulesX, rulesW])

  const ptInnerXEff =
    lowerRightRect?.x ??
    (effectivePtBarShape === 'reverseBezierPlate' && !lowerRightRect ? ptXEff + BEVEL_INSET : ptInnerX)
  const ptInnerYEff = lowerRightRect?.y ?? ptInnerY
  const ptInnerWEff = lowerRightRect?.width ?? ptInnerW
  const ptInnerHEff = lowerRightRect?.height ?? ptInnerH

  /** Pre-Modern raised P/T uses the contract slot (same as Modern dummy / Battle). */
  const useContractPtSlot = Boolean(
    (supportsModernDummyLayout || battleLayout || preModernRaisedPtChrome) &&
      lowerRightRect,
  )
  /** Pre-Modern: lowerRight is already the inner face — add a thin stroke margin, not full bevel inset. */
  const preModernPtStrokePad = preModernRaisedPtChrome ? Math.max(2, Math.round(FRAME_BOX_OUTER_STROKE_PX)) : BEVEL_INSET
  const ptFrameX = useContractPtSlot
    ? lowerRightRect!.x - (preModernRaisedPtChrome ? preModernPtStrokePad : BEVEL_INSET)
    : ptXEff
  const ptFrameY = useContractPtSlot
    ? lowerRightRect!.y - (preModernRaisedPtChrome ? preModernPtStrokePad : BEVEL_INSET)
    : ptY
  const ptFrameW = useContractPtSlot
    ? lowerRightRect!.width + 2 * (preModernRaisedPtChrome ? preModernPtStrokePad : BEVEL_INSET)
    : ptW
  const ptFrameH = useContractPtSlot
    ? lowerRightRect!.height + 2 * (preModernRaisedPtChrome ? preModernPtStrokePad : BEVEL_INSET)
    : ptH

  /**
   * UMPS adjustment (doc 04, group B): the GENERATED proxy P/T capsule is drawn at
   * 70% scale, anchored at the canonical slot center, with a +5px X nudge while the
   * M15 painted frame is OFF. Applied as a uniform Group transform so every capsule
   * shape (incl. reverse-Bezier) scales identically. Full-art layouts keep their
   * own slot geometry and are unaffected. Skipped when a layout supplies its own
   * lowerRight region (e.g. land full-art) to avoid double-transforming it.
   */
  const proxyPtScale = useMemo(
    () =>
      getProxyPtBoxDisplayRect({ x: ptXEff, y: ptY, width: ptW, height: ptH }),
    [ptXEff, ptY, ptW, ptH],
  )
  const applyProxyPtScale = !supportsFloatingTextTreatment && !lowerRightRect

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

  const ptReversePlateSpan = useMemo(() => {
    if (effectivePtBarShape !== 'reverseBezierPlate') return undefined
    const scaledArtW = (artW * ptFrameW) / Math.max(1, typeW)
    const rulesRight = rulesX + rulesW
    return {
      boxLeftStage: ptFrameX,
      artColumnLeftStage: rulesRight - scaledArtW,
      artColumnWidthStage: scaledArtW,
    }
  }, [effectivePtBarShape, artW, ptFrameW, typeW, ptFrameX, rulesX, rulesW])

  const ptPinlineContourOpts: PlateContourPathOptions | undefined = useMemo(() => {
    if (effectivePtBarShape !== 'reverseBezierPlate' || !ptReversePlateSpan) return undefined
    const { pathX, pathW } = reverseBezierPlatePathInLocalRect(ptReversePlateSpan, 0, ptFrameW)
    return { reverseHorizontalSpan: { pathX, pathW } }
  }, [effectivePtBarShape, ptReversePlateSpan, ptFrameW])

  const ptCornerRadius = preModernRaisedPtChrome ? PRE_MODERN_PT_BOX_CORNER_RADIUS_PX : barRadius

  const drawPtBody = useCallback(
    (ctx: CanvasRenderingContext2D, _shape: Konva.Shape) => {
      if (preModernRaisedPtChrome) {
        // Border only — transparent fill, barely-rounded square.
        ctx.beginPath()
        addFrameBoxPlateContourPath(ctx, 0, 0, ptFrameW, ptFrameH, ptCornerRadius, 'rounded', false)
        ctx.strokeStyle = outerStrokeColor
        ctx.lineWidth = Math.max(2, FRAME_BOX_OUTER_STROKE_PX * 2)
        ctx.stroke()
        return
      }
      const inner = createBoxPanelInnerFillStyle(
        ctx,
        ptFrameW,
        ptFrameH,
        effectivePtBoxColor,
        ptBoxGradientEnabled,
        ptBoxGradientDirection,
        ptBoxGradientSaturation,
        ptBoxGradientReversed,
        ptBoxBgImage,
        panelFrostEnabled,
        panelFrostOpacity,
      )
      drawBeveledFrameOnContext(ctx, ptFrameW, ptFrameH, ptCornerRadius, inner, 'raised', outerStrokeColor, bevelColors, {
        omitOuterStroke: true,
        shape: effectivePtBarShape,
        reversePlateSpan: ptReversePlateSpan,
      })
    },
    [
      preModernRaisedPtChrome,
      ptFrameW,
      ptFrameH,
      ptCornerRadius,
      effectivePtBarShape,
      ptReversePlateSpan,
      effectivePtBoxColor,
      ptBoxGradientEnabled,
      ptBoxGradientDirection,
      ptBoxGradientSaturation,
      ptBoxGradientReversed,
      ptBoxBgImage,
      panelFrostEnabled,
      panelFrostOpacity,
      outerStrokeColor,
      bevelColors,
    ],
  )

  const effectivePtFontKey = useEffectiveTypographyFontKey('ptTypography', ptTypography.fontKey)

  const ptFace = useMemo(
    () => resolveTypographyFontFace(effectivePtFontKey, ptTypography.weight),
    [effectivePtFontKey, ptTypography.weight],
  )
  const ptStack = ptFace.fontStack
  const ptFontStyleKonva = ptFace.fontStyle
  const ptFill = ptInkOnPanel
  const secondaryStyleFill = secondaryNameLightText
    ? SECONDARY_STYLE_TEXT_FILL_LIGHT
    : SECONDARY_STYLE_TEXT_FILL_DARK
  const secondaryStyleStroke = secondaryNameLightText
    ? SECONDARY_STYLE_TEXT_FILL_DARK
    : SECONDARY_STYLE_TEXT_FILL_LIGHT
  const secondaryStyleShadow = secondaryNameLightText ? '#000' : '#fff'

  const floorToHalfPx = useCallback((v: number) => Math.floor(v * 2) / 2, [])
  const ptDisplayFontSize = useMemo(() => {
    const target = typographyPtToStagePx(ptTypography.sizePt, TYPO_PT_BOX_REF_PX)
    const heightCap = ptInnerHEff * 0.92
    return floorToHalfPx(Math.min(target, Math.max(28, heightCap)))
  }, [ptTypography.sizePt, ptInnerHEff, floorToHalfPx])
  const ptTextPadX = 6

  const measureCtxRef = useRef<CanvasRenderingContext2D | null>(null)
  const ensureMeasureCtx = useCallback(() => {
    if (!measureCtxRef.current) {
      const c = document.createElement('canvas')
      measureCtxRef.current = c.getContext('2d')
    }
    return measureCtxRef.current
  }, [])
  const measurePtTextWidth = useCallback(
    (text: string, fontFamily: string, fontStyle: string, fontSize: number) => {
      const ctx = ensureMeasureCtx()
      if (!ctx) return 0
      ctx.font = buildCanvasFont(fontStyle, fontSize, fontFamily)
      return ctx.measureText(text).width
    },
    [ensureMeasureCtx],
  )
  const measurePtInk = useCallback(
    (text: string, fontFamily: string, fontStyle: string, fontSize: number): PtGlyphInkMetrics => {
      const ctx = ensureMeasureCtx()
      if (!ctx) {
        return { ascent: fontSize * 0.7, descent: 0, fontAscent: fontSize * 0.7, fontDescent: fontSize * 0.2 }
      }
      ctx.font = buildCanvasFont(fontStyle, fontSize, fontFamily)
      const m = ctx.measureText(text)
      const ascent = m.actualBoundingBoxAscent || fontSize * 0.7
      const descent = m.actualBoundingBoxDescent || 0
      const fontAscent = m.fontBoundingBoxAscent || ascent
      const fontDescent = m.fontBoundingBoxDescent || descent
      return { ascent, descent, fontAscent, fontDescent }
    },
    [ensureMeasureCtx],
  )

  const boxedPtLayout = useMemo(() => {
    if (pkmnPtSplit || spaceGothicPtInk || supportsFloatingTextTreatment) return null
    return layoutPtSlashCenteredText({
      power: String(cardPower ?? ''),
      toughness: String(cardToughness ?? ''),
      boxX: ptInnerXEff,
      boxY: ptInnerYEff,
      boxW: ptInnerWEff,
      boxH: ptInnerHEff,
      fontFamily: ptStack,
      fontStyle: ptFontStyleKonva,
      fontSize: ptDisplayFontSize,
      align: 'center',
      padX: ptTextPadX,
      measure: measurePtTextWidth,
      measureInk: measurePtInk,
    })
  }, [
    pkmnPtSplit,
    spaceGothicPtInk,
    supportsFloatingTextTreatment,
    cardPower,
    cardToughness,
    ptInnerXEff,
    ptInnerYEff,
    ptInnerWEff,
    ptInnerHEff,
    ptStack,
    ptFontStyleKonva,
    ptDisplayFontSize,
    measurePtTextWidth,
    measurePtInk,
    fontsLoaded,
  ])

  const floatingPtLayout = useMemo(() => {
    if ((!supportsFloatingTextTreatment && !spaceGothicPtInk) || pkmnPtSplit) return null
    const fontStyle = standardFullArt ? 'bold' : ptFontStyleKonva
    return layoutPtSlashCenteredText({
      power: String(cardPower ?? ''),
      toughness: String(cardToughness ?? ''),
      boxX: ptInnerXEff,
      boxY: ptInnerYEff,
      boxW: ptInnerWEff,
      boxH: ptInnerHEff,
      fontFamily: ptStack,
      fontStyle,
      fontSize: ptDisplayFontSize,
      align: 'center',
      padX: 6,
      measure: measurePtTextWidth,
      measureInk: measurePtInk,
    })
  }, [
    supportsFloatingTextTreatment,
    spaceGothicPtInk,
    pkmnPtSplit,
    standardFullArt,
    ptFontStyleKonva,
    cardPower,
    cardToughness,
    ptInnerXEff,
    ptInnerYEff,
    ptInnerWEff,
    ptInnerHEff,
    ptStack,
    ptDisplayFontSize,
    measurePtTextWidth,
    measurePtInk,
    fontsLoaded,
  ])

  if (!showPowerToughnessEffective) {
    return null
  }

  const halfW = ptInnerWEff / 2
  const battleDefenseText = String(battleDefense ?? '').trim()

  return (
    <Layer listening={false}>
      {/* Battle: Zendikar 8-point defense star at lower-right of rules — driven by battleDefense. */}
      {showBattleDefenseStar && lowerRightRect ? (
        <Group listening={false}>
          <Shape
            x={lowerRightRect.x}
            y={lowerRightRect.y}
            width={lowerRightRect.width}
            height={lowerRightRect.height}
            listening={false}
            perfectDrawEnabled={false}
            shadowColor="#000"
            shadowBlur={10}
            shadowOffset={{ x: 2, y: 3 }}
            shadowOpacity={0.55}
            sceneFunc={(ctx) => {
              const c = ctx as unknown as CanvasRenderingContext2D
              const cx = lowerRightRect.width / 2
              const cy = lowerRightRect.height / 2
              const outerR = Math.min(lowerRightRect.width, lowerRightRect.height) / 2
              const innerR = outerR * 0.52
              const points = 8
              c.beginPath()
              for (let i = 0; i < points * 2; i++) {
                const r = i % 2 === 0 ? outerR : innerR
                const a = -Math.PI / 2 + (i * Math.PI) / points
                const x = cx + Math.cos(a) * r
                const y = cy + Math.sin(a) * r
                if (i === 0) c.moveTo(x, y)
                else c.lineTo(x, y)
              }
              c.closePath()
              c.fillStyle = '#0a0a0a'
              c.fill()
              c.strokeStyle = '#f2f2f2'
              c.lineWidth = 4
              c.lineJoin = 'round'
              c.stroke()
            }}
          />
          <Text
            text={battleDefenseText}
            x={lowerRightRect.x}
            y={lowerRightRect.y}
            width={lowerRightRect.width}
            height={lowerRightRect.height}
            fontFamily={ptStack}
            fontStyle="bold"
            fontSize={Math.round(
              Math.min(lowerRightRect.width, lowerRightRect.height) *
                (battleDefenseText.length >= 2 ? 0.4 : 0.48),
            )}
            fill="#ffffff"
            verticalAlign="middle"
            align="center"
            listening={false}
          />
        </Group>
      ) : null}
      {/* Battle transform cue (4/4 ▶) is drawn in TextIconsLayer beside the last rules line. */}
      {/* PKMN: frame PNG already has the pill + divider — ink only, P and T in each half. Untouched. */}
      {showPowerToughness && supportsPowerToughnessBox && pkmnPtSplit && (
        <Group listening={false}>
          <Text
            text={String(cardPower ?? '')}
            x={ptInnerXEff}
            y={ptInnerYEff}
            width={halfW}
            height={ptInnerHEff}
            fontFamily={ptStack}
            fontStyle={ptFontStyleKonva}
            fontSize={ptDisplayFontSize}
            fill={ptFill}
            verticalAlign="middle"
            align="center"
            listening={false}
          />
          <Text
            text={String(cardToughness ?? '')}
            x={ptInnerXEff + halfW}
            y={ptInnerYEff}
            width={halfW}
            height={ptInnerHEff}
            fontFamily={ptStack}
            fontStyle={ptFontStyleKonva}
            fontSize={ptDisplayFontSize}
            fill={ptFill}
            verticalAlign="middle"
            align="center"
            listening={false}
          />
        </Group>
      )}
      {showPowerToughness &&
        supportsPowerToughnessBox &&
        !battleLayout &&
        !supportsFloatingTextTreatment &&
        !pkmnPtSplit &&
        !spaceGothicPtInk &&
        boxedPtLayout && (
        <Group
          x={applyProxyPtScale ? proxyPtScale.centerX : 0}
          y={applyProxyPtScale ? proxyPtScale.centerY : 0}
          offsetX={applyProxyPtScale ? proxyPtScale.centerX : 0}
          offsetY={applyProxyPtScale ? proxyPtScale.centerY : 0}
          scaleX={applyProxyPtScale ? proxyPtScale.scale : 1}
          scaleY={applyProxyPtScale ? proxyPtScale.scale : 1}
          listening={false}
        >
          <Shape
            x={ptFrameX}
            y={ptFrameY}
            sceneFunc={(ctx, shape) => drawPtBody(ctx as unknown as CanvasRenderingContext2D, shape)}
            listening={false}
            shadowColor={preModernRaisedPtChrome ? undefined : '#000'}
            shadowBlur={preModernRaisedPtChrome ? 0 : FRAME_SHADOW_BLUR_FEATHER}
            shadowOffset={preModernRaisedPtChrome ? undefined : FRAME_SHADOW_OFFSET}
            shadowOpacity={preModernRaisedPtChrome ? 0 : FRAME_SHADOW_OPACITY}
          />
          {([boxedPtLayout.power, boxedPtLayout.slash, boxedPtLayout.toughness] as const).map((part, i) => (
            <Text
              key={`pt-part-${i}`}
              text={part.text}
              x={part.x}
              y={part.y}
              width={part.width}
              height={part.height}
              fontFamily={ptStack}
              fontStyle={ptFontStyleKonva}
              fontSize={ptDisplayFontSize}
              fill={ptFill}
              verticalAlign="middle"
              align="center"
              listening={false}
            />
          ))}
          {!preModernRaisedPtChrome && (
          <Shape
            x={ptFrameX}
            y={ptFrameY}
            sceneFunc={(ctx, _shape) => {
              const c = ctx as unknown as CanvasRenderingContext2D
              c.beginPath()
              addFrameBoxPlateContourPath(c, 0, 0, ptFrameW, ptFrameH, ptCornerRadius, effectivePtBarShape, false, ptPinlineContourOpts)
              c.strokeStyle = outerStrokeColor
              c.lineWidth = FRAME_BOX_OUTER_STROKE_PX
              c.stroke()
            }}
            listening={false}
          />
          )}
        </Group>
      )}
      {showPowerToughness &&
        supportsPowerToughnessBox &&
        !battleLayout &&
        (supportsFloatingTextTreatment || spaceGothicPtInk) &&
        !pkmnPtSplit &&
        floatingPtLayout && (
        <Group listening={false}>
          {([floatingPtLayout.power, floatingPtLayout.slash, floatingPtLayout.toughness] as const).map(
            (part, i) => (
              <Text
                key={`pt-float-${i}`}
                text={part.text}
                x={part.x}
                y={part.y}
                width={part.width}
                height={part.height}
                fontFamily={ptStack}
                fontStyle={standardFullArt ? 'bold' : ptFontStyleKonva}
                fontSize={ptDisplayFontSize}
                fill={standardFullArt ? secondaryStyleFill : ptFill}
                stroke={standardFullArt ? secondaryStyleStroke : undefined}
                strokeWidth={standardFullArt ? SECONDARY_STYLE_STROKE_WIDTH : 0}
                shadowColor={standardFullArt ? secondaryStyleShadow : undefined}
                shadowBlur={standardFullArt ? SECONDARY_STYLE_SHADOW_BLUR : 0}
                shadowOffset={standardFullArt ? FRAME_SHADOW_OFFSET : undefined}
                verticalAlign="middle"
                align="center"
                listening={false}
              />
            ),
          )}
        </Group>
      )}
    </Layer>
  )
}

export default memo(PowerToughnessOverlayLayer)
