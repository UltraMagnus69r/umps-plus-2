import { resolveTypographyFontFace, resolveTypographyInkColor, typographyPtToStagePx } from '../../authority/typographyAuthority'
import { addPlaneswalkerModernV2RulesPanelPath } from './layers/planeswalkerModernV2RulesPanelPath'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Ellipse, Group, Layer, Line, Rect, Shape, Stage, Text } from 'react-konva'
import type Konva from 'konva'
import {
  BLEED_PX,
  DIMENSIONS,
  STAGE_EXPORT_HEIGHT,
  STAGE_EXPORT_WIDTH,
} from '../../authority/geometryAuthority'
import {
  BATTLE_STUDIO_PRESENTATION_ROTATION_DEG,
  battleStudioPresentationActive,
  getBattleStageSize,
} from '../../authority/battleLayoutAuthority'
import { getOuterBorderFill } from '../../authority/colorAuthority'
import { UI_PREVIEW_SURFACE } from '../../authority/panelSurfaceAuthority'
import { shouldRenderNameplateCrown } from '../../authority/crownLayoutAuthority'
import { getActiveLayoutCapabilitiesFromState, getActiveLayoutRegionsFromState, layoutRegionToStageRect } from '../../authority/layoutRegistry'
import type { LayoutId } from '../../authority/layoutTaxonomy'
import { useStudioPreviewShowBleed } from '../../hooks/useStudioPreviewShowBleed'
import { useCardStore } from '../../store/useCardStore'

import ArtLayer from './layers/ArtLayer'
import TextureBorderLayer from './layers/TextureBorderLayer'
import PkmnFrameLayer from './layers/PkmnFrameLayer'
import SpaceGothicFrameLayer from './layers/SpaceGothicFrameLayer'
import FrameLayer from './layers/FrameLayer'
import BattleTypePlateLayer from './layers/BattleTypePlateLayer'
import CrownLayer from './layers/CrownLayer'
import NamePlateLayer from './layers/NamePlateLayer'
import LandFullArtManaCircleLayer from './layers/LandFullArtManaCircleLayer'
import RulesTextBoxTextureLayer from './layers/RulesTextBoxTextureLayer'
import WatermarkLayer from './layers/WatermarkLayer'
import LandSecondaryArtLayer from './layers/LandSecondaryArtLayer'
import SpellTextBoxLayer from './layers/SpellTextBoxLayer'
import PreModernRulesTextBoxLayer from './layers/PreModernRulesTextBoxLayer'
import SagaClassChromeLayer from './layers/SagaClassChromeLayer'
import PreparedChromeLayer from './layers/PreparedChromeLayer'
import TextIconsLayer from './layers/TextIconsLayer'
import PlaneswalkerAbilitiesLayer from './layers/PlaneswalkerAbilitiesLayer'
import SetSymbolLayer from './layers/SetSymbolLayer'
import PowerToughnessOverlayLayer from './layers/PowerToughnessOverlayLayer'
import StartingLoyaltyOverlayLayer from './layers/StartingLoyaltyOverlayLayer'
import SecondaryNameLayer from './layers/SecondaryNameLayer'
import DebugOverlayLayer from './layers/DebugOverlayLayer'
import ReferenceLayer from './layers/ReferenceLayer'
import ClonedCardLayer from './layers/ClonedCardLayer'
import TransformBadge from './layers/TransformBadge'

export type KonvaStageProps = {
  /**
   * When false, this instance does not register as the app PNG exporter (e.g. Phase 12.1 modal duplicate).
   */
  registerExporter?: boolean
  /** When false, omits preview hover/lift surface class (modal / embedded clones). */
  previewSurfaceChrome?: boolean
}

type Size = { width: number; height: number }

function useContainerSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const cr = entry.contentRect
      setSize({ width: cr.width, height: cr.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return { ref, size }
}

/**
 * Stage orchestrator — canonical layer stack (Module 5.2 adds watermark + set symbol).
 * 1. Texture / Border
 * 2. Art
 * 3. Frame (art / type / rules bevels; name plate is separate)
 * 3a. Crown (Showcase flourish — above art + inner border + art frame, below name plate)
 * 3b. Name plate
 * 3c. Rules Text Box Surface FX / bundled plate / parchment (base fill), below watermark
 * 4. Watermark — rules-area mark, above rules-box background, below text
 * 5. Text & Icons
 * 6. Set symbol — Scryfall CDN SVG in type-line slot (above type-line text on the right)
 * 7. P/T overlay — box body, values, pinline above all face chrome (below clone/debug/reference)
 * 8. Cloned card printable overlay (trim-fitted; included in export)
 * 9. Debug / Overlay
 * 10. Reference overlay (editor ghost, excluded from export)
 *
 * Bleed fill uses cardData.bleedFillColor (see TextureBorderLayer). Export backplate matches.
 */
function KonvaStage({
  registerExporter = true,
  previewSurfaceChrome = true,
}: KonvaStageProps) {
  const registerStageExporter = useCardStore((s) => s.registerStageExporter)
  /** Preview-only; PNG export still uses `exportPngIncludeBleed` + full-stage capture. */
  const [studioPreviewShowBleed] = useStudioPreviewShowBleed()
  const currentLayout = useCardStore((s) => s.currentLayout)
  const clonedCardImage = useCardStore((s) => s.cardData.clonedCardImage)
  const activeLayout = useCardStore((s) => (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId)
  const modernPrintText = useCardStore((s) => s.cardData.modernPrintText)
  const borderlessRulesBacking = useCardStore((s) => s.cardData.borderlessRulesBacking)
  const borderlessRulesOpacity = useCardStore((s) => s.cardData.borderlessRulesOpacity)
  const crownAssetId = useCardStore((s) => (s.creatorStylePreview.crownAssetId ?? s.cardData.crownAssetId))
  const layoutCaps = useMemo(
    () =>
      getActiveLayoutCapabilitiesFromState({
        currentLayout,
        cardData: { layout: activeLayout },
      }),
    [currentLayout, activeLayout],
  )
  const showCrown = shouldRenderNameplateCrown({
    layout: activeLayout,
    currentLayout,
    crownAssetId,
  })
  const rulesOpacity = useCardStore((s) => s.cardData.rulesPanelTransparent ? s.cardData.rulesPanelOpacity / 100 : 1)
  const material = useCardStore((s) => s.cardData.rulesPanelMaterial)
  const useMaterial = Boolean(material) && !layoutCaps.supportsPreparedChrome &&
    (layoutCaps.supportsRulesTextBoxTexture || layoutCaps.supportsPreModernTextBoxFrame || layoutCaps.supportsPlaneswalkerModernV2Layout)
  const emblem = activeLayout.variant === 'emblem'
  const borderlessPlaneswalker = activeLayout.family === 'planeswalker' && activeLayout.variant === 'borderless'
  const translucentRules = !useMaterial && activeLayout.variant === 'borderless' &&
    layoutCaps.supportsRulesTextBoxTexture && (borderlessPlaneswalker || borderlessRulesBacking !== 'frame')
  const translucentRulesRect = (translucentRules || (emblem && !useMaterial))
    ? layoutRegionToStageRect(getActiveLayoutRegionsFromState({
        currentLayout,
        cardData: { layout: activeLayout },
      }).rulesText)
    : null
  const helperRules = activeLayout.variant === 'helper-card'
    ? layoutRegionToStageRect(getActiveLayoutRegionsFromState({ currentLayout, cardData: { layout: activeLayout } }).rulesText)
    : null
  const helperTypography = useCardStore(s => s.cardData.nameTypography)
  const helperFace = resolveTypographyFontFace(helperTypography.fontKey, helperTypography.weight)
  const helperFrontName = useCardStore((s) => activeLayout.variant === 'helper-card' ? s.cardData.name : '')
  const helperReverseName = useCardStore((s) => activeLayout.variant === 'helper-card' ? s.cardData.secondaryName : '')
  const usePrintRulesPanel = modernPrintText && activeLayout.variant === 'modern' &&
    (activeLayout.family === 'standard' || activeLayout.family === 'spell') &&
    layoutCaps.supportsRulesTextBoxTexture
  const showRulesTexture = usePrintRulesPanel ||
    layoutCaps.supportsPlaneswalkerModernV2Layout ||
    (layoutCaps.supportsRulesTextBoxTexture && !layoutCaps.supportsPreModernTextBoxFrame)
  const showBundledRulesPanel =
    layoutCaps.supportsPreModernTextBoxFrame || layoutCaps.supportsPlaneswalkerModernV2Layout
  const hiddenCloneChrome =
    currentLayout === 'Hidden' && String(clonedCardImage ?? '').trim().length > 0
  const staticTransformSide = useCardStore((s) => s.cardData.pairedFace?.kind === 'transform' ? s.cardData.pairedFace.side : null)
  const staticTransformStyle = useCardStore((s) => s.cardData.transformStyle)
  const staticTransform = staticTransformSide && (hiddenCloneChrome || layoutCaps.printOnlyStaticFrame)
  const stageRef = useRef<Konva.Stage | null>(null)

  const { ref: containerRef, size } = useContainerSize<HTMLDivElement>()
  const landscapeStage = layoutCaps.usesLandscapeStage === true
  /**
   * Battle Studio presentation helper (legacy flag). Landscape MotM is authored
   * on a landscape stage; PNG export rotates 90° CCW to portrait in exportService.
   */
  const battlePresentation = battleStudioPresentationActive(activeLayout)
  const battleSize = getBattleStageSize()
  const w = landscapeStage ? battleSize.width : DIMENSIONS.FULL_BLEED.width
  const h = landscapeStage ? battleSize.height : DIMENSIONS.FULL_BLEED.height
  const tw = landscapeStage ? battleSize.width - 2 * BLEED_PX : DIMENSIONS.TRIM.width
  const th = landscapeStage ? battleSize.height - 2 * BLEED_PX : DIMENSIONS.TRIM.height
  const exportW = landscapeStage ? battleSize.width : STAGE_EXPORT_WIDTH
  const exportH = landscapeStage ? battleSize.height : STAGE_EXPORT_HEIGHT

  const scale = useMemo(() => {
    const cw = size.width || 1
    const ch = size.height || 1
    // When presenting Battle rotated, the on-screen box swaps axes — fit to that.
    const fitW = battlePresentation
      ? studioPreviewShowBleed
        ? h
        : th
      : studioPreviewShowBleed
        ? w
        : tw
    const fitH = battlePresentation
      ? studioPreviewShowBleed
        ? w
        : tw
      : studioPreviewShowBleed
        ? h
        : th
    return Math.min(cw / fitW, ch / fitH)
  }, [
    size.width,
    size.height,
    w,
    h,
    tw,
    th,
    studioPreviewShowBleed,
    battlePresentation,
  ])

  const scaled = useMemo(
    () => ({ width: w * scale, height: h * scale }),
    [w, h, scale],
  )

  const previewW = Math.max(1, Math.round(scaled.width))
  const previewH = Math.max(1, Math.round(scaled.height))
  /** On-screen shell size after optional Battle presentation rotation. */
  const presentW = battlePresentation ? previewH : previewW
  const presentH = battlePresentation ? previewW : previewH
  const stageScaleX = previewW / w
  const stageScaleY = previewH / h
  /** Cap retina backing store for live typing; export path uses explicit full resolution. */
  const previewPixelRatio = useMemo(
    () => Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5),
    [],
  )

  const exportStage = useCallback(async () => {
    const stage = stageRef.current
    if (!stage) return document.createElement('canvas')

    const labelsLayer = stage.findOne('.layout-labels') as Konva.Layer | undefined
    const overlayLayer = stage.findOne('.debug-overlay') as Konva.Layer | undefined
    const referenceLayer = stage.findOne('.reference-overlay') as Konva.Layer | undefined
    const prevLabelsVisible = labelsLayer ? labelsLayer.visible() : undefined
    const prevOverlayVisible = overlayLayer ? overlayLayer.visible() : undefined
    const prevReferenceVisible = referenceLayer ? referenceLayer.visible() : undefined
    const prevWidth = stage.width()
    const prevHeight = stage.height()
    const prevScaleX = stage.scaleX()
    const prevScaleY = stage.scaleY()

    try {
      if (labelsLayer) labelsLayer.visible(false)
      if (overlayLayer) overlayLayer.visible(false)
      if (referenceLayer) referenceLayer.visible(false)
      stage.width(exportW)
      stage.height(exportH)
      stage.scale({ x: 1, y: 1 })
      stage.draw()

      const stageCanvas = stage.toCanvas({ pixelRatio: 1 })
      const TARGET_W = exportW
      const TARGET_H = exportH
      const out = document.createElement('canvas')
      out.width = TARGET_W
      out.height = TARGET_H
      const ctx = out.getContext('2d')
      if (!ctx) return out

      const state = useCardStore.getState()
      const bleedFill = state.cardData.bleedFillColor ?? 'auto'
      const outerKey = state.cardData.outerBorderColor ?? 'black'
      const outer = getOuterBorderFill(outerKey)
      if (typeof bleedFill === 'string' && /^#([0-9a-f]{6})$/i.test(bleedFill.trim())) {
        ctx.fillStyle = bleedFill.trim()
      } else if (outer.type === 'solid') {
        ctx.fillStyle = outer.hex
      } else {
        const g = ctx.createLinearGradient(0, 0, TARGET_W, 0)
        g.addColorStop(0, outer.hex1)
        g.addColorStop(1, outer.hex2)
        ctx.fillStyle = g
      }
      ctx.fillRect(0, 0, TARGET_W, TARGET_H)

      const sw = stageCanvas.width
      const sh = stageCanvas.height
      if (sw === TARGET_W && sh === TARGET_H) {
        ctx.drawImage(stageCanvas, 0, 0)
      } else {
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(stageCanvas, 0, 0, sw, sh, 0, 0, TARGET_W, TARGET_H)
      }

      return out
    } finally {
      if (labelsLayer && typeof prevLabelsVisible === 'boolean')
        labelsLayer.visible(prevLabelsVisible)
      if (overlayLayer && typeof prevOverlayVisible === 'boolean')
        overlayLayer.visible(prevOverlayVisible)
      if (referenceLayer && typeof prevReferenceVisible === 'boolean')
        referenceLayer.visible(prevReferenceVisible)
      stage.width(prevWidth)
      stage.height(prevHeight)
      stage.scale({ x: prevScaleX, y: prevScaleY })
      stage.draw()
    }
  }, [exportW, exportH])

  useEffect(() => {
    if (!registerExporter) return
    registerStageExporter(exportStage)
    return () => registerStageExporter(null)
  }, [registerExporter, exportStage, registerStageExporter])

  const shellClass = [
    previewSurfaceChrome ? UI_PREVIEW_SURFACE : '',
    'h-full w-full overflow-hidden flex items-center justify-center',
  ]
    .filter(Boolean)
    .join(' ')

  const onStagePointerDownForPan = useCallback((e: Konva.KonvaEventObject<PointerEvent>) => {
    const target = e.target
    const stage = target.getStage()
    if (!stage) return
    // Art placement owns drag when the art image (or its clip group) is hit.
    let node: Konva.Node | null = target
    while (node && node !== stage) {
      if (node.name() === 'art-placement') return
      node = node.getParent()
    }
    const evt = e.evt
    if (typeof evt.button === 'number' && evt.button !== 0) return
    window.dispatchEvent(
      new CustomEvent('umps-canvas-pan-start', {
        detail: {
          clientX: evt.clientX,
          clientY: evt.clientY,
          pointerId: evt.pointerId,
        },
      }),
    )
  }, [])

  const staticBadgeSize = Math.round(Math.min(w, h) * 0.075)
  const stageInner = (
    <Stage
      ref={stageRef}
      width={previewW}
      height={previewH}
      scaleX={stageScaleX}
      scaleY={stageScaleY}
      pixelRatio={previewPixelRatio}
      onPointerDown={onStagePointerDownForPan}
    >
        {/* Hidden + clone: printable proxy only (Module 4.1); editor overlays remain. */}
        {!hiddenCloneChrome && (
          <>
            {layoutCaps.printOnlyStaticFrame ? (
              /** PKMN basic lands — print-as-is frame PNG only (no art/text/chrome overlays). */
              <PkmnFrameLayer />
            ) : (
              <>
                {/* Battle uses this same Standard / Modern stack (supportsBattleChrome is false). */}
                <TextureBorderLayer />
                <ArtLayer />
                <PkmnFrameLayer />
                <SpaceGothicFrameLayer />
                <FrameLayer />
                {/* Over art (and empty art fill), under nameplate — all families including PKMN. */}
                {activeLayout.variant !== 'helper-card' && <SecondaryNameLayer />}
                {layoutCaps.supportsSagaClassChrome ? <SagaClassChromeLayer /> : null}
                {showCrown ? <CrownLayer /> : null}
                {layoutCaps.supportsNamePlateBox ? <NamePlateLayer /> : null}
                {showRulesTexture && !translucentRules && !useMaterial && !emblem && rulesOpacity > 0 ? <RulesTextBoxTextureLayer opacity={rulesOpacity} /> : null}
                {layoutCaps.supportsSpellTextBoxPanel && !useMaterial && rulesOpacity > 0 ? <SpellTextBoxLayer opacity={rulesOpacity} /> : null}
                {(useMaterial || (showBundledRulesPanel && !translucentRules && !usePrintRulesPanel)) && rulesOpacity > 0 ? <PreModernRulesTextBoxLayer opacity={rulesOpacity} material={useMaterial ? material : undefined} /> : null}
                {translucentRulesRect && (
                  <Layer listening={false}>
                    {borderlessPlaneswalker ? <Shape listening={false} sceneFunc={(context) => {
                      const ctx = context as unknown as CanvasRenderingContext2D
                      const { x, y, width, height } = translucentRulesRect
                      ctx.beginPath()
                      addPlaneswalkerModernV2RulesPanelPath(ctx, x, y, width, height, 18, false, 38)
                      const opacity = (borderlessRulesBacking === 'frame' ? 0.77 : borderlessRulesOpacity / 100) * rulesOpacity
                      ctx.fillStyle = borderlessRulesBacking === 'dark'
                        ? `rgba(23,21,26,${opacity})` : `rgba(224,229,236,${opacity})`
                      ctx.fill()
                    }} /> : <Rect
                      {...translucentRulesRect}
                      fill={emblem ? `rgba(209,210,223,${rulesOpacity})` : borderlessRulesBacking === 'dark' ? `rgba(23,21,26,${rulesOpacity})` : `rgba(243,238,224,${rulesOpacity})`}
                      stroke={emblem ? '#443e50' : borderlessRulesBacking === 'dark' ? '#927a6c' : '#66564c'}
                      opacity={emblem ? 1 : borderlessRulesOpacity / 100}
                      strokeWidth={emblem ? 8 : 4}
                      cornerRadius={emblem ? [20, 20, 32, 32] : 8}
                    />}
                  </Layer>
                )}
                {helperRules && (
                  <Layer listening={false}>
                    {[helperFrontName, helperReverseName].map((title, index) => {
                      const x = helperRules.x
                      const y = helperRules.y - 210 + index * 93
                      return (
                        <Group key={index}>
                          <Rect x={x} y={y} width={helperRules.width} height={76} cornerRadius={24} fill="#e8e3e8" stroke="#554b58" strokeWidth={6} />
                          <Ellipse x={x + 38} y={y + 38} radiusX={38} radiusY={38} fill="#51495b" stroke="#c7b8cf" strokeWidth={5} />
                          <Text text={index === 0 ? '▲' : '▼'} x={x} y={y} width={76} height={76} align="center" verticalAlign="middle" fill="#fff" fontSize={39} />
                          <Text text={title} x={x + 92} y={y} width={helperRules.width - 108} height={76} verticalAlign="middle" fontFamily={helperFace.fontStack} fontStyle={helperFace.fontStyle} fontSize={typographyPtToStagePx(helperTypography.sizePt, 47)} fill={resolveTypographyInkColor(helperTypography, '#231e25')} ellipsis wrap="none" />
                        </Group>
                      )
                    })}
                    {[0.2, 0.36, 0.52, 0.68, 0.84].map((fraction) => {
                      const y = helperRules.y + helperRules.height * fraction
                      return <Line key={fraction} points={[helperRules.x + 36, y, helperRules.x + helperRules.width - 36, y]} stroke="#948c80" strokeWidth={2} opacity={0.68} />
                    })}
                  </Layer>
                )}
                {/* Battle: type plate above rules parchment for clean MotM transition. */}
                {layoutCaps.usesLandscapeStage ? <BattleTypePlateLayer /> : null}
                {activeLayout.family === 'land' && !useMaterial && rulesOpacity > 0 ? <LandSecondaryArtLayer opacity={rulesOpacity} /> : null}
                {/* Rules bg (texture / parchment / plate) → watermark → rules text */}
                <WatermarkLayer />
                {layoutCaps.supportsPreparedChrome ? <PreparedChromeLayer /> : null}
                {layoutCaps.useLandFullArtManaCircle ? <LandFullArtManaCircleLayer /> : null}
                {layoutCaps.supportsPlaneswalkerAbilities ? <PlaneswalkerAbilitiesLayer /> : null}
                <TextIconsLayer />
                <SetSymbolLayer />
                <PowerToughnessOverlayLayer />
                {layoutCaps.supportsStartingLoyaltyBox ? <StartingLoyaltyOverlayLayer /> : null}
              </>
            )}
          </>
        )}
        <ClonedCardLayer />
        {staticTransform && (
          <Layer listening={false}>
            <TransformBadge
              x={staticTransformStyle === 'standard' && staticTransformSide === 'reverse'
                ? w - BLEED_PX - staticBadgeSize - 55 : BLEED_PX + 55}
              y={BLEED_PX + 54}
              size={staticBadgeSize}
              style={staticTransformStyle}
              reverse={staticTransformSide === 'reverse'}
            />
          </Layer>
        )}
        <DebugOverlayLayer />
        <ReferenceLayer />
    </Stage>
  )

  const trimPreviewW = Math.max(1, Math.round(tw * stageScaleX))
  const trimPreviewH = Math.max(1, Math.round(th * stageScaleY))
  const trimPresentW = battlePresentation ? trimPreviewH : trimPreviewW
  const trimPresentH = battlePresentation ? trimPreviewW : trimPreviewH
  const presentationRotateStyle = battlePresentation
    ? {
        transform: `rotate(${BATTLE_STUDIO_PRESENTATION_ROTATION_DEG}deg)`,
        transformOrigin: 'center center',
      }
    : undefined

  return (
    <div ref={containerRef} className={shellClass}>
      {studioPreviewShowBleed ? (
        <div
          data-studio-card-face
          data-battle-presentation={battlePresentation ? 'rotated-90' : undefined}
          style={{
            width: presentW,
            height: presentH,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          className="studio-card-face relative"
          aria-label={
            battlePresentation
              ? 'Battle preview (landscape MotM; PNG export rotates 90° CCW to portrait)'
              : undefined
          }
        >
          <div
            className="relative shrink-0"
            style={{ width: previewW, height: previewH, ...presentationRotateStyle }}
          >
            {stageInner}
          </div>
        </div>
      ) : (
        <div
          data-studio-card-face
          data-battle-presentation={battlePresentation ? 'rotated-90' : undefined}
          style={{
            width: trimPresentW,
            height: trimPresentH,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          className="studio-card-face relative shrink-0 overflow-hidden"
          aria-label={
            battlePresentation
              ? 'Battle trim preview (landscape MotM; PNG export rotates 90° CCW to portrait)'
              : 'Trim preview (studio Show bleed off; export bleed unchanged)'
          }
        >
          {/*
            Clip at the preview boundary only: full stage stays mounted/exportable;
            overflow hides bleed outside geometryAuthority BLEED_PX trim inset.
          */}
          <div
            className="relative shrink-0 overflow-hidden"
            style={{
              width: trimPreviewW,
              height: trimPreviewH,
              ...presentationRotateStyle,
            }}
          >
            <div
              className="absolute"
              style={{
                left: -BLEED_PX * stageScaleX,
                top: -BLEED_PX * stageScaleY,
                width: previewW,
                height: previewH,
              }}
            >
              {stageInner}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(KonvaStage)
