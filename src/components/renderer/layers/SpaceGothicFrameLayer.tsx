/**
 * Space Gothic ornate frame chrome — static PNG drawn in trim (1500×2100).
 * Mounted above ArtLayer so chrome sits over art edges; art shows through alpha=0 voids.
 */
import { memo } from 'react'
import { Ellipse, Group, Image, Layer, Line, Rect } from 'react-konva'
import { shallow } from 'zustand/shallow'
import { isSpaceGothicLayout } from '../../../authority/layoutTaxonomy'
import { getActiveLayoutRegionsFromState, layoutRegionToStageRect } from '../../../authority/layoutRegistry'
import { SPACE_GOTHIC_TREATMENT_INKS } from '../../../authority/spaceGothicTreatments'
import { SPACE_GOTHIC_FRAME_TRIM_RECT } from '../../../authority/spaceGothicLayoutAuthority'
import { resolveSpaceGothicFramePublicUrl } from '../../../data/spaceGothicFrameOptions'
import { useKonvaPublicImage } from '../../../hooks/useKonvaPublicImage'
import { useCardStore } from '../../../store/useCardStore'
import type { LayoutId } from '../../../authority/layoutTaxonomy'

function SpaceGothicFrameLayer() {
  const activeLayout = useCardStore((s) => (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId, shallow)
  const treatment = useCardStore((s) => s.creatorStylePreview.spaceGothicTreatment ?? s.cardData.spaceGothicTreatment)
  const enabled = isSpaceGothicLayout(activeLayout)
  const variant = enabled ? activeLayout.variant : 'with-pt'
  const src = enabled && treatment === 'original' ? resolveSpaceGothicFramePublicUrl(variant) : null

  const img = useKonvaPublicImage(src)

  if (!enabled) return null

  const { x, y, width, height } = SPACE_GOTHIC_FRAME_TRIM_RECT
  if (treatment !== 'original') {
    const colors = SPACE_GOTHIC_TREATMENT_INKS[treatment]
    const regions = getActiveLayoutRegionsFromState({ cardData: { layout: activeLayout } })
    const name = layoutRegionToStageRect(regions.nameBar)
    const withSides = variant === 'with-sides'
    const withFooter = variant === 'nameplate-footer'
    const plates = [
      { ...name, fill: colors.light },
      ...(!withFooter && !withSides ? [{ ...layoutRegionToStageRect(regions.typeLine), fill: colors.light }] : []),
      ...(!withFooter ? [{ ...layoutRegionToStageRect(regions.rulesText), fill: colors.rules }] : []),
      ...(variant === 'with-pt' && regions.lowerRight?.rect
        ? [{ ...layoutRegionToStageRect(regions.lowerRight.rect), fill: colors.light }] : []),
    ]
    const inset = 34
    const cornerSize = treatment === 'runic' ? 80 : 102
    const ornamentX = name.x + name.width * 0.5
    const ornamentY = name.y - 23
    return (
      <Layer listening={false}>
        <Rect x={x + inset} y={y + inset} width={width - inset * 2} height={height - inset * 2} cornerRadius={treatment === 'storybook' ? 60 : 10} stroke={colors.dark} strokeWidth={22} />
        <Rect x={x + inset} y={y + inset} width={width - inset * 2} height={height - inset * 2} cornerRadius={treatment === 'storybook' ? 56 : 7} stroke={colors.trim} strokeWidth={5} />
        {withSides && [x + inset + 20, x + width - inset - 20].map((rail) => (
          <Line key={rail} points={[rail, y + 110, rail, y + height - 110]} stroke={colors.trim} strokeWidth={8} dash={[45, 18]} />
        ))}
        {plates.map(({ fill, ...plate }) => (
          <Rect key={plate.y} {...plate} cornerRadius={treatment === 'storybook' ? 23 : 7} fill={fill} stroke={colors.dark} strokeWidth={10} />
        ))}
        <Line points={[ornamentX - 45, ornamentY + 18, ornamentX, ornamentY - 17, ornamentX + 45, ornamentY + 18]} closed fill={colors.dark} stroke={colors.trim} strokeWidth={5} />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
          <Group key={`${sx},${sy}`} x={sx < 0 ? x + inset : x + width - inset} y={sy < 0 ? y + inset : y + height - inset} scaleX={-sx} scaleY={-sy}>
            {treatment === 'storybook' ? (
              <Ellipse x={34} y={34} radiusX={31} radiusY={31} stroke={colors.trim} fill={colors.dark} strokeWidth={6} />
            ) : treatment === 'runic' ? (
              <Line points={[0, 0, cornerSize, 0, 42, 42, 0, cornerSize]} closed fill={colors.dark} stroke={colors.trim} strokeWidth={5} />
            ) : (
              <Line points={[0, 0, cornerSize, 0, cornerSize - 22, 22, 22, 22, 22, cornerSize - 22, 0, cornerSize]} closed fill={colors.dark} stroke={colors.trim} strokeWidth={5} />
            )}
          </Group>
        ))}
      </Layer>
    )
  }

  if (!img) return null

  return (
    <Layer listening={false}>
      <Image image={img} x={x} y={y} width={width} height={height} listening={false} />
    </Layer>
  )
}

export default memo(SpaceGothicFrameLayer)
