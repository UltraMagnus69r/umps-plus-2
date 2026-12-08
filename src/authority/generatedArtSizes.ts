import { getBattleArtRect } from './battleLayoutAuthority'
import { STAGE_HEIGHT, STAGE_WIDTH } from './geometryAuthority'
import { buildModernDummyStageRects } from './modernDummyLayoutAuthority'

export type ImageSize = { width: number; height: number }

export const GENERATED_ART_OPTIONS = [
  { id: 'portrait', label: 'Portrait', fit: 'Full Art', bounds: { width: STAGE_WIDTH, height: STAGE_HEIGHT } },
  { id: 'landscape', label: 'Landscape', fit: 'Standard Modern', bounds: buildModernDummyStageRects().art },
  { id: 'battle-landscape', label: 'B-Landscape', fit: 'Battle', bounds: getBattleArtRect() },
].map(({ bounds, ...option }) => ({
  ...option,
  width: Math.round(bounds.width),
  height: Math.round(bounds.height),
}))

export function getOpenAIArtSize({ width, height }: ImageSize): string {
  // The model requires 16px increments. Keep the source near the target
  // aspect ratio and within the non-experimental output area.
  const step = 16
  const maxPixels = 2560 * 1440
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)))
  const align = (pixels: number) => step * Math.floor(pixels * scale / step)
  return `${align(width)}x${align(height)}`
}
