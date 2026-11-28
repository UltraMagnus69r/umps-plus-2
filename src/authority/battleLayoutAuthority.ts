/**
 * Battle / Siege — geometry authority.
 * Plates/text = Standard / Modern M15 seats (unmoved — process step; may look odd).
 * Outer border + art: Modern seats rotated 90° CW (swap W↔H, radii TL→TR→BR→BL),
 * then seated on a **landscape** stage so the rotated footprint is not clipped.
 * Inner-border fill not drawn. No MotM / Zendikar side-column.
 */
import {
  BLEED_PX,
  INNER_BORDER_CORNER_RADIUS_MODERN,
  TRIM_CORNER_RADIUS_PX,
  getStandardLayoutGeometry,
} from './geometryAuthority'
import {
  buildModernDummyStageRects,
  getModernDummyManaStageRect,
  MODERN_DUMMY_INNER_BORDER_EXTRA_HEIGHT_PX,
} from './modernDummyLayoutAuthority'
import type { LayoutId } from './layoutTaxonomy'
import { isBattleLayout } from './layoutTaxonomy'

/** Portrait trim — matches Standard / Modern (1500×2100) before 90° CW. */
export const BATTLE_TRIM_WIDTH_PORTRAIT = 1500
export const BATTLE_TRIM_HEIGHT_PORTRAIT = 2100
/** @deprecated Alias — portrait trim width before rotate. */
export const BATTLE_TRIM_WIDTH = BATTLE_TRIM_WIDTH_PORTRAIT
/** @deprecated Alias — portrait trim height before rotate. */
export const BATTLE_TRIM_HEIGHT = BATTLE_TRIM_HEIGHT_PORTRAIT

/**
 * Landscape stage after 90° CW: trim becomes 2100×1500 → stage 2250×1650.
 * (Was portrait 1650×2250, which clipped the rotated border+art.)
 */
export const BATTLE_STAGE_WIDTH = BATTLE_TRIM_HEIGHT_PORTRAIT + 2 * BLEED_PX // 2250
export const BATTLE_STAGE_HEIGHT = BATTLE_TRIM_WIDTH_PORTRAIT + 2 * BLEED_PX // 1650

/** Pre-rotate trim radii (uniform). */
export const BATTLE_TRIM_CORNER_RADII_BEFORE_ROTATE = [
  TRIM_CORNER_RADIUS_PX,
  TRIM_CORNER_RADIUS_PX,
  TRIM_CORNER_RADIUS_PX,
  TRIM_CORNER_RADIUS_PX,
] as const

/** Pre-rotate Modern inner-border / art radii (TL/TR 30, BR/BL 175). */
export const BATTLE_ART_CORNER_RADII_BEFORE_ROTATE = INNER_BORDER_CORNER_RADIUS_MODERN

/** @deprecated Presentation rotate retired with side-column chrome. */
export const BATTLE_STUDIO_PRESENTATION_ROTATION_DEG = 90

/** @deprecated MotM left-tangent hack — unused. */
export const BATTLE_LEFT_CORNER_TANGENT_EXTRA_PX = 0

export type BattleStageRect = { x: number; y: number; width: number; height: number }
export type BattleCornerRadii = readonly [number, number, number, number]

/**
 * Swap W↔H and keep the same center (90° CW / CCW box geometry without a matrix).
 */
export function rotateBattleRect90CwAboutCenter(rect: BattleStageRect): BattleStageRect {
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  const width = rect.height
  const height = rect.width
  return {
    x: Math.round(cx - width / 2),
    y: Math.round(cy - height / 2),
    width,
    height,
  }
}

/**
 * 90° CW: each corner radius moves one step TL→TR→BR→BL
 * (newTL=oldBL, newTR=oldTL, newBR=oldTR, newBL=oldBR).
 * Former bottom becomes the new left edge.
 */
export function cycleBattleCornerRadii90Cw(radii: BattleCornerRadii): BattleCornerRadii {
  const [tl, tr, br, bl] = radii
  return [bl, tl, tr, br]
}

function translateBattleRect(rect: BattleStageRect, dx: number, dy: number): BattleStageRect {
  return {
    x: Math.round(rect.x + dx),
    y: Math.round(rect.y + dy),
    width: rect.width,
    height: rect.height,
  }
}

/**
 * Offset that seats a portrait-stage rect (after 90° CW about portrait center)
 * onto the landscape Battle stage with trim at (BLEED, BLEED).
 */
export function getBattlePortraitToLandscapeOffset(): { dx: number; dy: number } {
  const portraitTrim = getBattleTrimRectBeforeRotate()
  const rotatedOnPortrait = rotateBattleRect90CwAboutCenter(portraitTrim)
  const landscapeTrim = {
    x: BLEED_PX,
    y: BLEED_PX,
    width: BATTLE_TRIM_HEIGHT_PORTRAIT,
    height: BATTLE_TRIM_WIDTH_PORTRAIT,
  }
  return {
    dx: landscapeTrim.x - rotatedOnPortrait.x,
    dy: landscapeTrim.y - rotatedOnPortrait.y,
  }
}

/** Drawn Battle trim radii after 90° CW (still uniform). */
export const BATTLE_TRIM_CORNER_RADII = cycleBattleCornerRadii90Cw(BATTLE_TRIM_CORNER_RADII_BEFORE_ROTATE)

/** Drawn Battle art radii after 90° CW. */
export const BATTLE_ART_CORNER_RADII = cycleBattleCornerRadii90Cw(BATTLE_ART_CORNER_RADII_BEFORE_ROTATE)
export const BATTLE_ART_CORNER_RADIUS_PX = BATTLE_ART_CORNER_RADII[0]

/**
 * Battle no longer owns a separate chrome layer — Studio uses the Standard / Modern
 * (modernDummy) stack. Kept for taxonomy callers; always false.
 */
export function layoutUsesBattleChrome(_layout: Partial<LayoutId> | null | undefined): boolean {
  return false
}

export function getBattleStageSize(): { width: number; height: number } {
  return { width: BATTLE_STAGE_WIDTH, height: BATTLE_STAGE_HEIGHT }
}

export function getBattleBleedRect(): BattleStageRect {
  return { x: 0, y: 0, width: BATTLE_STAGE_WIDTH, height: BATTLE_STAGE_HEIGHT }
}

function modern(): ReturnType<typeof buildModernDummyStageRects> {
  return buildModernDummyStageRects()
}

/**
 * Pre-rotate Modern inner-border stage rect (canonical + modernDummy bottom extend).
 */
export function getBattleModernInnerBorderRectBeforeRotate(): BattleStageRect {
  const g = getStandardLayoutGeometry()
  return {
    x: g.innerX,
    y: g.innerY,
    width: g.innerW,
    height: g.innerH + MODERN_DUMMY_INNER_BORDER_EXTRA_HEIGHT_PX,
  }
}

/**
 * Drawn Battle art / former-inner-border aperture after 90° CW, seated on landscape stage.
 */
export function getBattleModernInnerBorderRect(): BattleStageRect {
  const rotated = rotateBattleRect90CwAboutCenter(getBattleModernInnerBorderRectBeforeRotate())
  const { dx, dy } = getBattlePortraitToLandscapeOffset()
  return translateBattleRect(rotated, dx, dy)
}

/**
 * Art aperture — Modern inner-border seat, rotated 90° CW onto landscape stage
 * (plates stay portrait M15 numbers — unmoved this step).
 */
export function getBattleArtRect(): BattleStageRect {
  return getBattleModernInnerBorderRect()
}

/** Same seat as art for Battle (inner-border chrome itself is not drawn). */
export function getBattleInnerBorderRect(): BattleStageRect {
  return getBattleModernInnerBorderRect()
}

/** @deprecated No separate Battle art bottom extend. */
export const BATTLE_ART_BOTTOM_EXTEND_PX = 0

/** Studio presentation rotate — permanently off (portrait Standard / Modern baseline). */
export function battleStudioPresentationActive(
  _layout: Partial<LayoutId> | null | undefined,
): boolean {
  return false
}

export function getBattleNameRect(): BattleStageRect {
  return { ...modern().nameBar }
}

export function getBattleManaRect(): BattleStageRect {
  return { ...getModernDummyManaStageRect() }
}

/** No transform seat on Standard / Modern baseline — empty rect at mana origin. */
export function getBattleTransformRect(): BattleStageRect {
  const m = getModernDummyManaStageRect()
  return { x: m.x, y: m.y, width: 0, height: 0 }
}

export function getBattleTypeRect(): BattleStageRect {
  return { ...modern().typeLine }
}

/** Set symbol sits on the type line (same as Standard / Modern contract path). */
export function getBattleSetSymbolRect(): BattleStageRect {
  const t = modern().typeLine
  const size = Math.round(Math.min(t.height * 0.85, 94))
  return {
    x: Math.round(t.x + t.width - size - 8),
    y: Math.round(t.y + (t.height - size) / 2),
    width: size,
    height: size,
  }
}

export function getBattleRulesRect(): BattleStageRect {
  return { ...modern().rulesText }
}

/** Defense maps to Modern lower-right / P-T slot. */
export function getBattleDefenseRect(): BattleStageRect {
  return { ...modern().lowerRight }
}

export function getBattleBackFacePTRect(): BattleStageRect {
  return { ...modern().lowerRight }
}

export function getBattleCollectorRect(): BattleStageRect {
  return {
    x: Math.round(0.06 * BATTLE_TRIM_WIDTH + BLEED_PX),
    y: Math.round(0.94 * BATTLE_TRIM_HEIGHT + BLEED_PX),
    width: Math.round(0.88 * BATTLE_TRIM_WIDTH),
    height: Math.round(0.05 * BATTLE_TRIM_HEIGHT),
  }
}

export function getBattleHologramRect(): BattleStageRect {
  return { x: 0, y: 0, width: 0, height: 0 }
}

/** Pre-rotate portrait trim (Standard Modern seat on portrait stage). */
export function getBattleTrimRectBeforeRotate(): BattleStageRect {
  return {
    x: BLEED_PX,
    y: BLEED_PX,
    width: BATTLE_TRIM_WIDTH_PORTRAIT,
    height: BATTLE_TRIM_HEIGHT_PORTRAIT,
  }
}

/**
 * Drawn outer-border / trim after 90° CW, seated as landscape trim on Battle stage
 * (75,75 × 2100×1500).
 */
export function getBattleTrimRect(): BattleStageRect {
  const rotated = rotateBattleRect90CwAboutCenter(getBattleTrimRectBeforeRotate())
  const { dx, dy } = getBattlePortraitToLandscapeOffset()
  return translateBattleRect(rotated, dx, dy)
}

export function getBattleTrimCornerRadii(): BattleCornerRadii {
  return BATTLE_TRIM_CORNER_RADII
}

export function getBattleInnerBorderCornerRadii(): BattleCornerRadii {
  return BATTLE_ART_CORNER_RADII
}

export function getBattleLeftCornerHorizontalRadius(): number {
  return BATTLE_ART_CORNER_RADIUS_PX
}

/** True when layout is Battle family (taxonomy only; chrome flag is separate). */
export function isBattleFamilyLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return isBattleLayout(layout)
}

export const BATTLE_SIEGE_DEFAULT_REMINDER =
  "(As a Siege enters, choose an opponent to protect it. You and others can attack it. When it's defeated, exile it, then cast it transformed.)"

export function normalizeBattleDefense(value: unknown): string {
  return String(value ?? '').trim()
}

export function formatBattleBackFacePT(power: unknown, toughness: unknown): string {
  const p = String(power ?? '').trim()
  const t = String(toughness ?? '').trim()
  if (!p || !t) return ''
  return `${p}/${t}`
}
