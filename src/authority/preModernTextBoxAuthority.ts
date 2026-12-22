import { BEVEL_INSET, getStandardLayoutGeometry } from './geometryAuthority'

/** Standard / Land Pre-Modern — fixed rules text box outer frame height (stage px @ 600 DPI). */
export const PRE_MODERN_TEXT_BOX_OUTER_Y = 1396
/** 20% shorter than the original 715 px; top edge stays at {@link PRE_MODERN_TEXT_BOX_OUTER_Y}. */
export const PRE_MODERN_TEXT_BOX_OUTER_H = 572

/** Gap between rules text-box outer bottom and raised P/T box top (stage px). */
export const PRE_MODERN_PT_BELOW_RULES_GAP_PX = 20
export type PreModernTextBoxStageRect = {
  x: number
  y: number
  width: number
  height: number
}

/** Outer recessed frame — x/width match the pre-modern art box outer frame. */
export function getPreModernTextBoxOuterRect(): PreModernTextBoxStageRect {
  const { artX, artW } = getStandardLayoutGeometry()
  return {
    x: artX,
    y: PRE_MODERN_TEXT_BOX_OUTER_Y,
    width: artW,
    height: PRE_MODERN_TEXT_BOX_OUTER_H,
  }
}

/** Inset rules / fill region inside the recessed frame (matches art-box inner inset). */
export function getPreModernTextBoxInnerRect(): PreModernTextBoxStageRect {
  const outer = getPreModernTextBoxOuterRect()
  return {
    x: outer.x + BEVEL_INSET,
    y: outer.y + BEVEL_INSET,
    width: outer.width - 2 * BEVEL_INSET,
    height: outer.height - 2 * BEVEL_INSET,
  }
}

/**
 * Type-line strip for fixed Pre-Modern text-box layouts: art outer bottom → rules box top.
 * Spell parchment typeStripH overruns the fixed rules outer and was seating type text too low.
 */
export function getPreModernFixedTextBoxTypeLineRect(
  faceTypeLine: PreModernTextBoxStageRect,
): PreModernTextBoxStageRect {
  const height = Math.max(1, PRE_MODERN_TEXT_BOX_OUTER_Y - faceTypeLine.y)
  return {
    x: faceTypeLine.x,
    y: faceTypeLine.y,
    width: faceTypeLine.width,
    height,
  }
}

/** Leave enough room for two digits on each side of the slash. */
export function getPreModernRaisedPtBoxInnerRect(): PreModernTextBoxStageRect {
  const rules = getPreModernTextBoxInnerRect()
  const width = 200
  return {
    x: rules.x + rules.width - width,
    y: rules.y + rules.height + 2 * BEVEL_INSET + PRE_MODERN_PT_BELOW_RULES_GAP_PX,
    width,
    height: 62,
  }
}
