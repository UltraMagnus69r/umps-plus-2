/**
 * Battle path helpers — retained for trim / inner-border utilities.
 * Art clip for Battle now uses the Standard / Modern contract art window
 * (ArtLayer clipX/Y/W/H), not a Battle-only inner-border aperture.
 */
import {
  getBattleInnerBorderRect,
  getBattleInnerBorderCornerRadii,
  getBattleTrimCornerRadii,
} from '../../../authority/battleLayoutAuthority'

type RoundRectRadii = readonly [number, number, number, number] | number

export function addBattleRoundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: RoundRectRadii,
  expand = 0,
): void {
  const r = typeof radii === 'number' ? [radii, radii, radii, radii] : radii
  const tl = Math.max(0, r[0] + expand)
  const tr = Math.max(0, r[1] + expand)
  const br = Math.max(0, r[2] + expand)
  const bl = Math.max(0, r[3] + expand)
  const left = x - expand
  const top = y - expand
  const right = x + w + expand
  const bottom = y + h + expand
  ctx.moveTo(left + tl, top)
  ctx.lineTo(right - tr, top)
  ctx.quadraticCurveTo(right, top, right, top + tr)
  ctx.lineTo(right, bottom - br)
  ctx.quadraticCurveTo(right, bottom, right - br, bottom)
  ctx.lineTo(left + bl, bottom)
  ctx.quadraticCurveTo(left, bottom, left, bottom - bl)
  ctx.lineTo(left, top + tl)
  ctx.quadraticCurveTo(left, top, left + tl, top)
  ctx.closePath()
}

export function addBattleTrimPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.beginPath()
  addBattleRoundRectPath(ctx, x, y, w, h, getBattleTrimCornerRadii(), 0)
}

/** Modern inner-border mat path (not the art window). */
export function addBattleArtInnerClipPath(ctx: CanvasRenderingContext2D): void {
  const border = getBattleInnerBorderRect()
  addBattleArtInnerClipPathForRect(ctx, border.x, border.y, border.width, border.height)
}

export function addBattleArtInnerClipPathForRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.beginPath()
  const radii = getBattleInnerBorderCornerRadii()
  addBattleRoundRectPath(ctx, x, y, w, h, radii, 0)
}
