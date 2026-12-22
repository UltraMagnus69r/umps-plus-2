import type { CardData } from '../store/useCardStore'
import { getTransformBadgeSeat, isTransformBadgeOnRight } from './pairedFaceRenderAuthority'
import { PKMN_NAME_TEXT_LEFT_INSET } from './pkmnLayoutAuthority'
import { isPkmnLayout, type LayoutId } from './layoutTaxonomy'

/** One origin for the printed title and any subtitle aligned under it. */
export function nameRowGeometry(
  row: Parameters<typeof getTransformBadgeSeat>[0],
  artX: number,
  layout: LayoutId,
  caps: { supportsPreModernFooterLayout: boolean; suppressNameBarManaCostRendering: boolean },
  paired: CardData['pairedFace'],
  style: CardData['transformStyle'],
) {
  const transform = paired?.kind === 'transform'
  const markerOnRight = transform && isTransformBadgeOnRight(style, paired.side)
  const marker = getTransformBadgeSeat(row, markerOnRight, transform && paired.side === 'front')
  const preModern = caps.supportsPreModernFooterLayout
  const centered = caps.suppressNameBarManaCostRendering
  const nameMinX = preModern && !centered ? artX : row.x
  const inset = centered || preModern ? 0 : isPkmnLayout(layout) ? PKMN_NAME_TEXT_LEFT_INSET : 10
  const nameTextX = transform && !markerOnRight
    ? Math.max(nameMinX + inset, row.x + marker.clearance) : nameMinX + inset
  return { nameTextX, nameMinX, marker, markerOnRight }
}
