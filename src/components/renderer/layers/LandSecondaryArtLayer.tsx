import { resolveTypographyFontFace, resolveTypographyInkColor, typographyPtToStagePx } from '../../../authority/typographyAuthority'
import { memo, useEffect, useState } from 'react'
import { Ellipse, Group, Image, Layer, Rect, Text } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  getActiveLayoutCapabilitiesFromState,
  getActiveLayoutRegionsFromState,
  layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import { resolveClassicBasicLand } from '../../../authority/classicBasicLandAuthority'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import { resolveLandPanelPublicUrl } from '../../../data/landPanelOptions'
import { useCardStore } from '../../../store/useCardStore'

/**
 * Land / Standard + Land / Borderless — fills the rules-text region with a bundled panel image.
 * Preview/export: same Konva stage stack as primary art; export uses full stage snapshot.
 */
function LandSecondaryArtLayer({ opacity = 1 }: { opacity?: number }) {
  const typography = useCardStore(s => s.cardData.typeTypography)
  const { currentLayout, activeLayout, panelId, classicBasicLand, typeLine } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      classicBasicLand: s.cardData.classicBasicLand,
      typeLine: s.cardData.typeLine,
      panelId: s.cardData.landSecondaryPanelId,
    }),
    shallow,
  )

  const caps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const supportsSecondaryArt = caps.supportsLandSecondaryArtInRulesRegion

  const framed = activeLayout.variant === 'framed-full-art'
  const classic = framed
    ? resolveClassicBasicLand({ family: 'land', variant: 'modern' }, true, typeLine)
    : resolveClassicBasicLand(activeLayout, classicBasicLand, typeLine)
  const url = classic
    ? `/mana/classic/land-glyphs/${classic.basic}.png`
    : supportsSecondaryArt ? resolveLandPanelPublicUrl(panelId) : null
  const regions = getActiveLayoutRegionsFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const rulesRect = layoutRegionToStageRect(regions.rulesText)
  const rx = rulesRect.x
  const ry = rulesRect.y
  const rum = rulesRect.width
  const ruh = rulesRect.height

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

  if (framed) {
    const plate = layoutRegionToStageRect(regions.typeLine)
    const [type, subtype] = typeLine.split(/\s*[—–-]\s*/, 2)
    const cy = plate.y + plate.height / 2
    const cx = plate.x + plate.width / 2
    const radius = plate.height * 0.62
    const face = resolveTypographyFontFace(typography.fontKey, typography.weight)
    const fontSize = typographyPtToStagePx(typography.sizePt, plate.height * 0.47)
    return (
      <Layer opacity={opacity} listening={false}>
        <Text text={type} x={plate.x + 16} y={plate.y} width={plate.width * 0.45} height={plate.height} verticalAlign="middle" fontFamily={face.fontStack} fontStyle={face.fontStyle} fontSize={fontSize} fill={resolveTypographyInkColor(typography, '#161416')} />
        {subtype && <Text text={subtype} x={cx + radius + 14} y={plate.y} width={plate.width * 0.37} height={plate.height} verticalAlign="middle" fontFamily={face.fontStack} fontStyle={face.fontStyle} fontSize={fontSize} fill={resolveTypographyInkColor(typography, '#161416')} />}
        {classic && img && (
          <Group>
            <Ellipse x={cx} y={cy} radiusX={radius} radiusY={radius} fill={classic.color} stroke="#eee9df" strokeWidth={5} />
            <Image image={img} x={cx - radius * 0.68} y={cy - radius * 0.68} width={radius * 1.36} height={radius * 1.36} />
          </Group>
        )}
      </Layer>
    )
  }
  if (!url || !img) return null

  if (classic) {
    const scale = Math.min(rum * 0.44 / img.naturalWidth, ruh * 0.72 / img.naturalHeight)
    const width = img.naturalWidth * scale
    const height = img.naturalHeight * scale
    return (
      <Layer opacity={opacity} listening={false}>
        <Rect {...rulesRect} fill={classic.color} />
        <Image image={img} x={rx + (rum - width) / 2} y={ry + (ruh - height) * 0.43} width={width} height={height} shadowColor="#24322c" shadowBlur={4} shadowOpacity={0.4} shadowOffsetY={5} />
      </Layer>
    )
  }

  const iw = img.naturalWidth || 1
  const ih = img.naturalHeight || 1
  const scale = Math.max(rum / iw, ruh / ih)
  const dw = iw * scale
  const dh = ih * scale
  const dx = rx + (rum - dw) / 2
  const dy = ry + (ruh - dh) / 2

  return (
    <Layer opacity={opacity} listening={false}>
      <Group clipX={rx} clipY={ry} clipWidth={rum} clipHeight={ruh} listening={false}>
        <Image image={img} x={dx} y={dy} width={dw} height={dh} listening={false} />
      </Group>
    </Layer>
  )
}

export default memo(LandSecondaryArtLayer)
