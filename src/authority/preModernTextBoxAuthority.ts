import { BEVEL_INSET, getStandardLayoutGeometry } from './geometryAuthority'

/** Standard / Land Pre-Modern — fixed rules text box outer frame height (stage px @ 600 DPI). */
export const PRE_MODERN_TEXT_BOX_OUTER_Y = 1396
/** 20% shorter than the original 715 px; top edge stays at {@link PRE_MODERN_TEXT_BOX_OUTER_Y}. */
export const PRE_MODERN_TEXT_BOX_OUTER_H = 572

/** Gap between rules text-box outer bottom and raised P/T box top (stage px). */
export const PRE_MODERN_PT_BELOW_RULES_GAP_PX = 20
/** Raised Pre-Modern P/T box scale vs classic Modern slot (~50% smaller). */
export const PRE_MODERN_PT_BOX_SIZE_SCALE = 0.5
/** Barely-rounded corner radius for Pre-Modern P/T chrome (stage px). */
export const PRE_MODERN_PT_BOX_CORNER_RADIUS_PX = 6
/** Width/height ratio so the half-scale box stays slightly wider than tall (square-ish). */
export const PRE_MODERN_PT_BOX_ASPECT = 1.15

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

/**
 * Raised Pre-Modern P/T inner slot — ~50% of classic size, square-ish, 20px below rules outer.
 * Right edge aligns with the classic Modern P/T inner right.
 */
export function getPreModernRaisedPtBoxInnerRect(): PreModernTextBoxStageRect {
  const { ptInnerX, ptInnerW, ptInnerH } = getStandardLayoutGeometry()
  const outer = getPreModernTextBoxOuterRect()
  const height = Math.max(36, Math.round(Math.min(ptInnerW, ptInnerH) * PRE_MODERN_PT_BOX_SIZE_SCALE))
  const width = Math.max(height, Math.round(height * PRE_MODERN_PT_BOX_ASPECT))
  const classicRight = ptInnerX + ptInnerW
  return {
    x: classicRight - width,
    y: outer.y + outer.height + PRE_MODERN_PT_BELOW_RULES_GAP_PX,
    width,
    height,
  }
}
