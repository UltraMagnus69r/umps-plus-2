import {
  fitSingleLineFontSize,
  TYPE_LINE_BASE_HEIGHT_RATIO,
  TYPE_MIN_FONT,
} from '../components/renderer/layers/textIconsShared'
import {
  resolveTypographyFontFace,
  typographyPtToStagePx,
  type CardFieldTypography,
} from './typographyAuthority'

export function resolveSpellPreModernTypeFontSizePx(
  ctx: CanvasRenderingContext2D | null,
  input: {
    typeLine: string
    typeLineMaxWidth: number
    typeH: number
    typography: CardFieldTypography
  },
): number {
  const typeBaseFont = Math.max(1, Math.floor(input.typeH * TYPE_LINE_BASE_HEIGHT_RATIO))
  const typeTargetPx = typographyPtToStagePx(input.typography.sizePt, typeBaseFont)
  const face = resolveTypographyFontFace(input.typography.fontKey, input.typography.weight)
  return fitSingleLineFontSize(ctx, {
    text: String(input.typeLine ?? ''),
    fontFamily: face.fontStack,
    fontStyle: face.fontStyle,
    startSize: typeTargetPx,
    minSize: Math.min(TYPE_MIN_FONT, typeTargetPx),
    maxWidth: Math.max(1, input.typeLineMaxWidth),
  })
}
