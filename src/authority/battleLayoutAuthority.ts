/**
 * Battle / Siege — geometry authority.
 * Plates/text = Standard / Modern M15 seats (unmoved — process step; may look odd).
 * Outer border + art: Modern seats rotated 90° CW (swap W↔H, radii TL→TR→BR→BL),
 * then seated on a **landscape** stage so the rotated footprint is not clipped.
 * Inner-border fill not drawn. No MotM / Zendikar side-column.
 */
import {
  BEVEL_INSET,
  BLEED_PX,
  INNER_BORDER_CORNER_RADIUS_MODERN,
  TRIM_CORNER_RADIUS_PX,
  getStandardLayoutGeometry,
} from './geometryAuthority'
import { MODERN_DUMMY_INNER_BORDER_EXTRA_HEIGHT_PX } from './modernDummyLayoutAuthority'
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

/** @deprecated No separate Battle art bottom extend. */
export const BATTLE_ART_BOTTOM_EXTEND_PX = 0

/** Studio presentation rotate — permanently off (portrait Standard / Modern baseline). */
export function battleStudioPresentationActive(
  _layout: Partial<LayoutId> | null | undefined,
): boolean {
  return false
}

/**
 * Zendikar-measured MotM landscape stack seats (Invasion of Zendikar, stage 2250×1650).
 * Outer border + art stay on the rotated landscape aperture; only chrome plates use these.
 * Source: media/battle-zendikar-compare/zendikar-measurements.json
 */
const ZENDIKAR_FACE = {
  name: { x: 293, y: 133, width: 1823, height: 141 },
  transform: { x: 293, y: 133, width: 141, height: 141 },
  mana: { x: 1868, y: 152, width: 222, height: 105 },
  type: { x: 293, y: 941, width: 1823, height: 135 },
  setSymbol: { x: 2009, y: 957, width: 91, height: 101 },
  rules: { x: 293, y: 1076, width: 1823, height: 441 },
  defense: { x: 1969, y: 1394, width: 133, height: 133 },
  backFacePT: { x: 1862, y: 1388, width: 105, height: 48 },
  /** Left black-border strip; collector text draws at −90° (90° left). */
  collector: { x: 83, y: 166, width: 202, height: 1319 },
} as const satisfies Record<string, BattleStageRect>

/** Seat polish (outer trim size/shape unchanged). */
const BATTLE_ART_RIGHT_EXTEND_PX = 100
const BATTLE_RULES_BOTTOM_EXTEND_PX = 20
const BATTLE_COLLECTOR_LEFT_NUDGE_PX = 14
/** MotM stack (name/type/rules/defense/holo) — slide left together. */
const BATTLE_STACK_LEFT_NUDGE_PX = 15
const BATTLE_HOLOGRAM_W = 120
const BATTLE_HOLOGRAM_H = 70

function nudgeBattleStackX(rect: BattleStageRect): BattleStageRect {
  return { ...rect, x: rect.x - BATTLE_STACK_LEFT_NUDGE_PX }
}

/**
 * Art aperture — landscape Modern seat, extended rightward for MotM fill.
 * Radii/stroke/shadow callers keep using getBattleInnerBorderCornerRadii().
 */
export function getBattleArtRect(): BattleStageRect {
  const base = getBattleModernInnerBorderRect()
  return {
    ...base,
    width: base.width + BATTLE_ART_RIGHT_EXTEND_PX,
  }
}

/** Same seat as art for Battle (inner-border chrome itself is not drawn). */
export function getBattleInnerBorderRect(): BattleStageRect {
  return getBattleArtRect()
}

/**
 * Name-plate outer top (inner − BEVEL) should match art top.
 * Contract stores the *inner* seat, so nudge inner down by BEVEL_INSET.
 */
function battleNameInnerY(): number {
  return getBattleArtRect().y + BEVEL_INSET
}

function battleNameTopAlignDy(): number {
  return battleNameInnerY() - ZENDIKAR_FACE.name.y
}

export function getBattleNameRect(): BattleStageRect {
  const dy = battleNameTopAlignDy()
  return nudgeBattleStackX({ ...ZENDIKAR_FACE.name, y: ZENDIKAR_FACE.name.y + dy })
}

export function getBattleManaRect(): BattleStageRect {
  const dy = battleNameTopAlignDy()
  return nudgeBattleStackX({ ...ZENDIKAR_FACE.mana, y: ZENDIKAR_FACE.mana.y + dy })
}

/** Transform / DFC mark at left of Zendikar name plate. */
export function getBattleTransformRect(): BattleStageRect {
  const dy = battleNameTopAlignDy()
  return nudgeBattleStackX({ ...ZENDIKAR_FACE.transform, y: ZENDIKAR_FACE.transform.y + dy })
}

export function getBattleTypeRect(): BattleStageRect {
  return nudgeBattleStackX({ ...ZENDIKAR_FACE.type })
}

/** Set symbol on the type line (Zendikar measure). */
export function getBattleSetSymbolRect(): BattleStageRect {
  return nudgeBattleStackX({ ...ZENDIKAR_FACE.setSymbol })
}

/** Rules panel — Zendikar seat, +20px height stretched downward. */
export function getBattleRulesRect(): BattleStageRect {
  return nudgeBattleStackX({
    ...ZENDIKAR_FACE.rules,
    height: ZENDIKAR_FACE.rules.height + BATTLE_RULES_BOTTOM_EXTEND_PX,
  })
}

/** Defense star seat — bottom-right of rules; tracks rules bottom extend. */
export function getBattleDefenseRect(): BattleStageRect {
  return nudgeBattleStackX({
    ...ZENDIKAR_FACE.defense,
    y: ZENDIKAR_FACE.defense.y + BATTLE_RULES_BOTTOM_EXTEND_PX,
  })
}

/**
 * MotM transform cue (4/4 ▶) — 2× prior size. Triangle tip pins to the rules
 * box right edge; rules text wraps left of this gutter and never covers the cue.
 */
export const BATTLE_TRANSFORM_CUE = {
  /** Stage font for "4/4" — 2× prior MotM cue (~34 → 68+). */
  fontSize: 72,
  gapPtToTri: 10,
  /** Triangle tip flush to the rules panel's right edge. */
  rulesEdgePad: 2,
  /** Air between rules text column and the "4/4" ink. */
  textToCuePad: 18,
} as const

/** Gutter for 2× "4/4 ▶" + pads; rules autofit/wrap stop before this band. */
export const BATTLE_TRANSFORM_CUE_GUTTER_PX = 260

/** MotM rules text insets — shared by autofit and the transform cue seat. */
export const BATTLE_RULES_TEXT_INSETS = {
  top: 22,
  left: 32,
  /**
   * Clears BR defense star + hologram. Official MotM keeps air under "shuffle."
   * before the star/holo band.
   */
  bottom: 128,
  /**
   * Right gutter holds the 2× transform cue (arrow at rules right edge).
   * Autofit/wrap use this so oracle never paints over 4/4 ▶.
   */
  right: BATTLE_TRANSFORM_CUE_GUTTER_PX,
} as const

/**
 * Content seat inside the rules parchment (stage px). Autofit targets this rect;
 * transform cue occupies the reserved right gutter (never under rules ink).
 */
export function getBattleRulesTextContentRect(): BattleStageRect {
  const rules = getBattleRulesRect()
  const { top, left, bottom, right } = BATTLE_RULES_TEXT_INSETS
  return {
    x: rules.x + left,
    y: rules.y + top,
    width: Math.max(200, rules.width - left - right),
    height: Math.max(90, rules.height - top - bottom),
  }
}

/**
 * Fallback seat for the MotM transform cue (TextIcons prefers live last-line Y).
 * Width spans the reserved right gutter; arrow pins to the rules right edge.
 */
export function getBattleBackFacePTRect(): BattleStageRect {
  const rules = getBattleRulesRect()
  const content = getBattleRulesTextContentRect()
  const height = Math.round(BATTLE_TRANSFORM_CUE.fontSize * 1.15)
  return {
    x: content.x + content.width + BATTLE_TRANSFORM_CUE.textToCuePad,
    y: Math.round(content.y + content.height - height - 4),
    width: Math.max(
      80,
      rules.x + rules.width - BATTLE_TRANSFORM_CUE.rulesEdgePad - (content.x + content.width),
    ),
    height,
  }
}

/**
 * Left vertical collector strip — nudged left, vertically centered on art box.
 * Text draw uses +90° rotation on this strip.
 */
export function getBattleCollectorRect(): BattleStageRect {
  const art = getBattleArtRect()
  const col = ZENDIKAR_FACE.collector
  return {
    x: col.x - BATTLE_COLLECTOR_LEFT_NUDGE_PX,
    y: Math.round(art.y + (art.height - col.height) / 2),
    width: col.width,
    height: col.height,
  }
}

/** Hologram oval centered on the bottom edge of the rules box. */
export function getBattleHologramRect(): BattleStageRect {
  const rules = getBattleRulesRect()
  return {
    x: Math.round(rules.x + rules.width / 2 - BATTLE_HOLOGRAM_W / 2),
    y: Math.round(rules.y + rules.height - BATTLE_HOLOGRAM_H / 2),
    width: BATTLE_HOLOGRAM_W,
    height: BATTLE_HOLOGRAM_H,
  }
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
