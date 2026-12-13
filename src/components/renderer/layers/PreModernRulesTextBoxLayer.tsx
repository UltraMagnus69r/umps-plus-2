import { memo, useEffect, useMemo, useState } from 'react'
import { Image, Layer, Rect, Shape } from 'react-konva'
import { shallow } from 'zustand/shallow'
import { BEVEL_INSET } from '../../../authority/geometryAuthority'
import { getBattleRulesRect } from '../../../authority/battleLayoutAuthority'
import { getModernDummyTextBoxInnerRect } from '../../../authority/modernDummyLayoutAuthority'
import { getPreModernTextBoxInnerRect } from '../../../authority/preModernTextBoxAuthority'
import { isBattleLayout } from '../../../authority/layoutTaxonomy'
import {
  getPlaneswalkerModernV2TextBoxOuterRect,
  PW_MODERN_V2_RULES_BOX_BOTTOM_BOW_DEPTH_PX,
  PW_MODERN_V2_RULES_BOX_BOTTOM_CORNER_RADIUS_PX,
} from '../../../authority/planeswalkerModernV2LayoutAuthority'
import { getActiveLayoutCapabilitiesFromState, getActiveLayoutRegionsFromState, layoutRegionToStageRect } from '../../../authority/layoutRegistry'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import {
  isNonePreModernRulesTextBoxId,
  resolvePreModernRulesTextBoxPublicUrl,
} from '../../../data/preModernRulesTextBoxOptions'
import { useCardStore } from '../../../store/useCardStore'
import {
  createImagePatternForBowedRulesPanel,
  fillPlaneswalkerModernV2RulesPanel,
} from './planeswalkerModernV2RulesPanelPath'

/** Plain white fill when Rules Text Box = None (no plate/parchment chrome). */
const NONE_RULES_BOX_FILL = '#ffffff'

/**
 * Standard / Land / Planeswalker — bundled rules text box background inside the recessed frame.
 * Modern V2 fills the bowed rules panel silhouette (flat top/sides, bowed bottom).
 * `none` draws a plain white plate (no parchment chrome asset).
 */
function PreModernRulesTextBoxLayer({ opacity, material }: { opacity: number; material?: string }) {
  const { currentLayout, activeLayout, panelId } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      panelId: (s.creatorStylePreview.preModernRulesTextBoxId ?? s.cardData.preModernRulesTextBoxId),
    }),
    shallow,
  )

  const caps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })

  const modernV2Layout = caps.supportsPlaneswalkerModernV2Layout
  const showBundledRulesPanel = Boolean(material) || caps.supportsPreModernTextBoxFrame || modernV2Layout
  const backgroundId = material ?? panelId
  const noneFill = isNonePreModernRulesTextBoxId(backgroundId)
  const url = showBundledRulesPanel && !noneFill ? resolvePreModernRulesTextBoxPublicUrl(backgroundId) : null

  const innerRect = useMemo(() => {
    if (!showBundledRulesPanel) return null
    if (modernV2Layout) return null
    /** Battle: Zendikar wide bottom rules seat — not portrait M15 text-box rect. */
    if (isBattleLayout(activeLayout)) return getBattleRulesRect()
    if (!caps.supportsPreModernTextBoxFrame) {
      const regions = getActiveLayoutRegionsFromState({ currentLayout, cardData: { layout: activeLayout } })
      return layoutRegionToStageRect(regions.rulesText)
    }
    return caps.supportsModernDummyLayout ? getModernDummyTextBoxInnerRect() : getPreModernTextBoxInnerRect()
  }, [showBundledRulesPanel, modernV2Layout, caps.supportsModernDummyLayout, caps.supportsPreModernTextBoxFrame, currentLayout, activeLayout])

  const modernV2Panel = useMemo(() => {
    if (!modernV2Layout) return null
    const outer = getPlaneswalkerModernV2TextBoxOuterRect()
    return {
      x: outer.x,
      y: outer.y,
      panelW: outer.width - 2 * BEVEL_INSET,
      panelH: outer.height - 2 * BEVEL_INSET,
      bowDepth: PW_MODERN_V2_RULES_BOX_BOTTOM_BOW_DEPTH_PX,
      bottomCornerR: PW_MODERN_V2_RULES_BOX_BOTTOM_CORNER_RADIUS_PX,
    }
  }, [modernV2Layout])

  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!url) {
      setImg(null)
      return
    }
    const im = new window.Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => setImg(im)
    im.onerror = () => setImg(null)
    im.src = url
    return () => {
      setImg(null)
    }
  }, [url])

  if (!showBundledRulesPanel) return null
  if (!noneFill && (!url || !img)) return null

  if (modernV2Panel) {
    const { x, y, panelW, panelH, bowDepth, bottomCornerR } = modernV2Panel
    return (
      <Layer opacity={opacity} listening={false}>
        <Shape
          x={x}
          y={y}
          listening={false}
          sceneFunc={(ctx, _shape) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            const fill =
              noneFill || !img
                ? NONE_RULES_BOX_FILL
                : (createImagePatternForBowedRulesPanel(c, img, panelW, panelH, bowDepth) ??
                  NONE_RULES_BOX_FILL)
            fillPlaneswalkerModernV2RulesPanel(
              c,
              BEVEL_INSET,
              BEVEL_INSET,
              panelW,
              panelH,
              bowDepth,
              fill,
              bottomCornerR,
            )
          }}
        />
      </Layer>
    )
  }

  if (!innerRect) return null

  if (noneFill) {
    return (
      <Layer opacity={opacity} listening={false}>
        <Rect
          x={innerRect.x}
          y={innerRect.y}
          width={innerRect.width}
          height={innerRect.height}
          fill={NONE_RULES_BOX_FILL}
          listening={false}
        />
      </Layer>
    )
  }

  return (
    <Layer opacity={opacity} listening={false}>
      <Image
        image={img!}
        x={innerRect.x}
        y={innerRect.y}
        width={innerRect.width}
        height={innerRect.height}
        listening={false}
      />
    </Layer>
  )
}

export default memo(PreModernRulesTextBoxLayer)
