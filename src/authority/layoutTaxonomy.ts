import { getPlaneswalkerModernV2InnerBorderCornerRadius } from './planeswalkerModernV2LayoutAuthority'
import { MODERN_DUMMY_INNER_BORDER_EXTRA_HEIGHT_PX } from './modernDummyLayoutAuthority'
import type { CardLayoutMode } from './geometryAuthority'
import {
  INNER_BORDER_CORNER_RADIUS_MODERN,
  SPELL_PRE_MODERN_INNER_BORDER_CORNER_RADIUS_PX,
} from './geometryAuthority'

export type LayoutFamily =
  | 'standard'
  | 'land'
  | 'spell'
  | 'battle'
  | 'prepared'
  | 'planeswalker'
  | 'pkmn'
  | 'space-gothic'

export type LayoutVariant =
  | 'modern'
  | 'modern-v2'
  | 'adventure'
  | 'pre-modern'
  | 'borderless'
  | 'full-art'
  | 'saga'
  | 'saga-creature'
  | 'class'
  /** Standard-family copy of Modern seating/chrome. */
  | 'station-artifact'
  | 'prototype'
  | 'extended-art'
  | 'framed-full-art'
  | 'token'
  | 'token-short'
  | 'token-textless'
  | 'emblem'
  | 'helper-card'
  /** Land-family copy of Modern seating/chrome. */
  | 'station-land'
  | 'white'
  | 'blue'
  | 'red'
  | 'green'
  | 'dark'
  | 'multicolor'
  | 'colorless'
  | 'forest'
  | 'island'
  | 'mountain'
  | 'plains'
  | 'swamp'
  /** Space Gothic chrome builds. */
  | 'with-pt'
  | 'with-sides'
  | 'nameplate-footer'
  | 'name-type-rules'

export type LayoutId = {
  family: LayoutFamily
  variant: LayoutVariant
}

export const DEFAULT_LAYOUT_ID: LayoutId = {
  family: 'standard',
  variant: 'modern',
}

export const layoutCompatibility: Record<LayoutFamily, readonly LayoutVariant[]> = {
  standard: ['modern', 'station-artifact', 'prototype', 'pre-modern', 'extended-art', 'borderless', 'full-art', 'saga-creature', 'token', 'token-short', 'token-textless', 'emblem', 'helper-card'],
  land: ['modern', 'station-land', 'pre-modern', 'extended-art', 'borderless', 'full-art', 'framed-full-art'],
  spell: ['modern', 'pre-modern', 'extended-art', 'saga', 'class'],
  battle: ['modern'],
  prepared: ['modern', 'adventure'],
  planeswalker: ['modern', 'modern-v2', 'pre-modern', 'borderless', 'full-art'],
  /** PKMN: color or basic-land static pre-made frame variant (no Colors recolor). */
  pkmn: [
    'white',
    'blue',
    'red',
    'green',
    'dark',
    'multicolor',
    'colorless',
    'forest',
    'island',
    'mountain',
    'plains',
    'swamp',
  ],
  /** Space Gothic: ornate gold/cyan PNG chrome; variant = completeness build. */
  'space-gothic': ['with-pt', 'with-sides', 'name-type-rules', 'nameplate-footer'],
}

export const LAYOUT_FAMILY_LABELS: Record<LayoutFamily, string> = {
  standard: 'Standard',
  land: 'Land',
  spell: 'Spell',
  battle: 'Battle',
  prepared: 'Prepared',
  planeswalker: 'Planeswalker',
  pkmn: 'PKMN',
  'space-gothic': 'Space Gothic',
}

export const LAYOUT_VARIANT_LABELS: Record<LayoutVariant, string> = {
  modern: 'Modern',
  'modern-v2': 'Post-Modern',
  adventure: 'Adventure',
  'pre-modern': 'Pre-Modern',
  borderless: 'Borderless',
  'full-art': 'Full Art',
  saga: 'Saga',
  'saga-creature': 'Saga Creature',
  class: 'Class',
  'station-artifact': 'Station Artifact',
  prototype: 'Prototype',
  'extended-art': 'Extended Art',
  'framed-full-art': 'Framed Full-Art Basic',
  token: 'Token',
  'token-short': 'Token · Short Text',
  'token-textless': 'Token · Textless',
  emblem: 'Emblem',
  'helper-card': 'Helper Card',
  'station-land': 'Station Land',
  white: 'White',
  blue: 'Blue',
  red: 'Red',
  green: 'Green',
  dark: 'Dark',
  multicolor: 'Multicolor',
  colorless: 'Colorless',
  forest: 'Forest',
  island: 'Island',
  mountain: 'Mountain',
  plains: 'Plains',
  swamp: 'Swamp',
  'with-pt': 'With P/T',
  'with-sides': 'With Sides',
  'nameplate-footer': 'Nameplate + Footer',
  'name-type-rules': 'Name / Type / Rules',
}

export function getLayoutFamilyLabel(family: LayoutFamily): string {
  return LAYOUT_FAMILY_LABELS[family] ?? family
}

export function getLayoutVariantLabel(variant: LayoutVariant): string {
  return LAYOUT_VARIANT_LABELS[variant] ?? variant
}

export function getAllowedVariantsForFamily(family: LayoutFamily): readonly LayoutVariant[] {
  return layoutCompatibility[family]
}

export function isVariantCompatible(family: LayoutFamily, variant: LayoutVariant): boolean {
  return layoutCompatibility[family].includes(variant)
}

export function getDefaultVariantForFamily(family: LayoutFamily): LayoutVariant {
  const [first] = layoutCompatibility[family]
  return first ?? 'modern'
}

function normalizeFamily(value: unknown): LayoutFamily {
  if (
    value === 'standard' ||
    value === 'land' ||
    value === 'spell' ||
    value === 'battle' ||
    value === 'prepared' ||
    value === 'planeswalker' ||
    value === 'pkmn' ||
    value === 'space-gothic'
  )
    return value
  return DEFAULT_LAYOUT_ID.family
}

function normalizeVariant(value: unknown): LayoutVariant {
  if (value === 'standard') return 'modern'
  if (value === 'modern-dummy') return 'modern'
  if (value === 'borderless-dummy') return 'borderless'
  /** Legacy: planeswalker was a Standard variant id before planeswalker became its own family. */
  if (value === 'planeswalker') return 'modern'
  if (
    value === 'modern' ||
    value === 'modern-v2' ||
    value === 'adventure' ||
    value === 'pre-modern' ||
    value === 'borderless' ||
    value === 'full-art' ||
    value === 'saga' ||
    value === 'saga-creature' ||
    value === 'class' ||
    value === 'station-artifact' ||
    value === 'prototype' ||
    value === 'extended-art' ||
    value === 'framed-full-art' ||
    value === 'token' ||
    value === 'token-short' ||
    value === 'token-textless' ||
    value === 'emblem' ||
    value === 'helper-card' ||
    value === 'station-land' ||
    value === 'white' ||
    value === 'blue' ||
    value === 'red' ||
    value === 'green' ||
    value === 'dark' ||
    value === 'multicolor' ||
    value === 'colorless' ||
    value === 'forest' ||
    value === 'island' ||
    value === 'mountain' ||
    value === 'plains' ||
    value === 'swamp' ||
    value === 'with-pt' ||
    value === 'with-sides' ||
    value === 'nameplate-footer' ||
    value === 'name-type-rules'
  )
    return value
  return DEFAULT_LAYOUT_ID.variant
}

export function normalizeLayout(layout: Partial<LayoutId> | null | undefined): LayoutId {
  const legacyFamily = (layout as { family?: unknown } | null | undefined)?.family
  const legacyVariant = (layout as { variant?: unknown } | null | undefined)?.variant
  if (legacyFamily === 'saga') return { family: 'spell', variant: 'saga' }
  if (legacyFamily === 'class') return { family: 'spell', variant: 'class' }
  if (legacyFamily === 'standard' && legacyVariant === 'extended') {
    return { family: 'standard', variant: 'full-art' }
  }
  if (legacyFamily === 'standard' && legacyVariant === 'planeswalker') {
    return { family: 'planeswalker', variant: 'modern' }
  }
  if (legacyFamily === 'warframe') return { family: 'standard', variant: 'modern' }
  if (
    legacyFamily === 'special' ||
    legacyVariant === 'ascendant' ||
    legacyVariant === 'tarot'
  ) {
    return { family: 'standard', variant: 'modern' }
  }
  const family = normalizeFamily(layout?.family)
  const variant = normalizeVariant(layout?.variant)
  if (isVariantCompatible(family, variant)) return { family, variant }
  return { family, variant: getDefaultVariantForFamily(family) }
}

/**
 * Resolve an explicit layout-family / variant picker change.
 */
export function resolveRequestedLayoutSwitch(
  current: Partial<LayoutId> | null | undefined,
  requested: Partial<LayoutId> | null | undefined,
): LayoutId {
  const cur = normalizeLayout(current)
  const requestedFamily = normalizeFamily(requested?.family ?? cur.family)
  const allowed = getAllowedVariantsForFamily(requestedFamily)
  const requestedVariant = normalizeVariant(requested?.variant ?? cur.variant)
  const nextVariant = allowed.includes(requestedVariant)
    ? requestedVariant
    : getDefaultVariantForFamily(requestedFamily)
  return { family: requestedFamily, variant: nextVariant }
}

export function isStandardBorderlessLikeLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' ||
      normalized.family === 'land' ||
      normalized.family === 'planeswalker') &&
    (normalized.variant === 'borderless' || normalized.variant === 'full-art')
  )
}

/**
 * Edge-to-bleed art / inner art-frame suppression: Standard, Land, or Planeswalker with borderless or full-art variant.
 */
export function isBorderlessArtTreatmentLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' ||
      normalized.family === 'land' ||
      normalized.family === 'planeswalker') &&
    (normalized.variant === 'borderless' || normalized.variant === 'full-art')
  )
}

/** Standard / Full Art — floating-text full-art treatment (not Land / Full Art mana-circle frame). */
export function isStandardFullArtLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'standard' && normalized.variant === 'full-art'
}

/** Full-art variant frame treatment (Standard, Land, or Planeswalker). */
export function isFullArtVariantLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' ||
      normalized.family === 'land' ||
      normalized.family === 'planeswalker') &&
    normalized.variant === 'full-art'
  )
}

/** Land / Full Art layout authority gate (mana-circle land frame). */
export function isLandFullArtLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'land' && normalized.variant === 'full-art'
}

/** Standard / Borderless — Modern chrome with full-bleed art (no inner border). */
export function isStandardModernBorderlessLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' ||
      normalized.family === 'land' ||
      normalized.family === 'planeswalker') &&
    normalized.variant === 'borderless'
  )
}

/** Planeswalker layout family (any variant). */
export function isPlaneswalkerLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).family === 'planeswalker'
}

/** Planeswalker / Modern V2 — bowed art, right-offset rules column, badge gutter. */
export function isPlaneswalkerModernV2Layout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'planeswalker' && normalized.variant === 'modern-v2'
}

/** Planeswalker Modern + Modern V2 — expandable vertically centered ability row boxes. */
export function isPlaneswalkerModernAbilityBoxLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    normalized.family === 'planeswalker' &&
    (normalized.variant === 'modern' || normalized.variant === 'modern-v2')
  )
}

/** Standard / Land Station variants — Modern seating/chrome twins (PKMN untouched). */
export function isStationLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' && normalized.variant === 'station-artifact') ||
    (normalized.family === 'land' && normalized.variant === 'station-land')
  )
}

/** Modern + Station chrome twins (Standard/Land Station copies Modern recipe seating). */
export function isModernOrStationChromeVariant(variant: LayoutVariant): boolean {
  return (
    variant === 'modern' ||
    variant === 'station-artifact' ||
    variant === 'station-land'
  )
}

/** Standard / Land / Spell / Planeswalker Modern-family chrome (inner-border + plate seating). */
export function isModernDummyLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return (
    (normalized.family === 'standard' ||
      normalized.family === 'land' ||
      normalized.family === 'spell' ||
      normalized.family === 'battle' ||
      normalized.family === 'prepared' ||
      normalized.family === 'planeswalker') &&
    (normalized.variant === 'modern' ||
      normalized.variant === 'adventure' ||
      normalized.variant === 'prototype' ||
      normalized.variant === 'extended-art' ||
      normalized.variant === 'framed-full-art' ||
      normalized.variant === 'modern-v2' ||
      normalized.variant === 'borderless' ||
      normalized.variant === 'station-artifact' ||
      normalized.variant === 'station-land')
  )
}

/** Battle / Siege family (Standard / Modern seating via modernDummy stack). */
export function isBattleLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).family === 'battle'
}

/** Prepared Creatures — split rules + nested mini-spell. */
export function isPreparedLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).family === 'prepared'
}

/** Spell / Saga — right art, left chapter column. */
export function isSagaLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'spell' && normalized.variant === 'saga'
}

/** Standard / Saga Creature — reminder strip + split chapters/art + creature rules + P/T. */
export function isSagaCreatureLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'standard' && normalized.variant === 'saga-creature'
}

/** Spell / Class — left art, right level column (CC Class orientation; opposite of Saga). */
export function isClassLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'spell' && normalized.variant === 'class'
}

/** Standard, Land, or Spell with the Pre-Modern variant. */
export function isPreModernLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).variant === 'pre-modern'
}

/** Spell family with the Pre-Modern variant. */
export function isSpellPreModernLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'spell' && normalized.variant === 'pre-modern'
}

/** PKMN family — static pre-made frames; color is the variant (no Colors recolor). */
export function isPkmnLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).family === 'pkmn'
}

/** Space Gothic — ornate static PNG chrome; variant is completeness build. */
export function isSpaceGothicLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return normalizeLayout(layout).family === 'space-gothic'
}

/** Full-card static PNG frame families (PKMN + Space Gothic) — no identity recolor / procedural plates. */
export function isStaticPngFrameLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  return isPkmnLayout(layout) || isSpaceGothicLayout(layout)
}

const PKMN_BASIC_LAND_VARIANTS = new Set<LayoutVariant>([
  'forest',
  'island',
  'mountain',
  'plains',
  'swamp',
])

/** PKMN basic-land full-art frames (baked nameplate; no rules / P/T chrome). */
export function isPkmnBasicLandLayout(layout: Partial<LayoutId> | null | undefined): boolean {
  const normalized = normalizeLayout(layout)
  return normalized.family === 'pkmn' && PKMN_BASIC_LAND_VARIANTS.has(normalized.variant)
}

/** Inner-border mat corner radii for the active layout variant (Konva `cornerRadius`). */
export function getInnerBorderCornerRadius(
  layout: Partial<LayoutId> | null | undefined,
): number | readonly number[] {
  if (isPreModernLayout(layout)) return SPELL_PRE_MODERN_INNER_BORDER_CORNER_RADIUS_PX
  if (isPlaneswalkerModernV2Layout(layout)) return getPlaneswalkerModernV2InnerBorderCornerRadius()
  return INNER_BORDER_CORNER_RADIUS_MODERN
}

export type InnerBorderFrameInput = {
  trimY: number
  trimH: number
  innerX: number
  innerY: number
  innerW: number
  innerH: number
}

/**
 * Pre-Modern: extend the inner-border mat downward so the bottom inset from trim
 * matches the top inset (innerY − trimY). Modern layouts return the canonical rect.
 */
export function getInnerBorderStageRect(
  layout: Partial<LayoutId> | null | undefined,
  frame: InnerBorderFrameInput,
): Pick<InnerBorderFrameInput, 'innerX' | 'innerY' | 'innerW' | 'innerH'> {
  if (isModernDummyLayout(layout)) {
    return {
      innerX: frame.innerX,
      innerY: frame.innerY,
      innerW: frame.innerW,
      innerH: frame.innerH + MODERN_DUMMY_INNER_BORDER_EXTRA_HEIGHT_PX,
    }
  }
  if (!isPreModernLayout(layout)) {
    return {
      innerX: frame.innerX,
      innerY: frame.innerY,
      innerW: frame.innerW,
      innerH: frame.innerH,
    }
  }
  const topMargin = frame.innerY - frame.trimY
  return {
    innerX: frame.innerX,
    innerY: frame.innerY,
    innerW: frame.innerW,
    innerH: Math.max(1, frame.trimH - 2 * topMargin),
  }
}

export function layoutFromLegacyMode(mode: CardLayoutMode): LayoutId {
  switch (mode) {
    case 'Land':
      return { family: 'land', variant: 'modern' }
    case 'Saga':
      return { family: 'spell', variant: 'saga' }
    case 'Saga Creature':
      return { family: 'standard', variant: 'saga-creature' }
    case 'Class':
      return { family: 'spell', variant: 'class' }
    case 'Full Art':
      return { family: 'standard', variant: 'full-art' }
    case 'Extended Art':
      return { family: 'planeswalker', variant: 'modern' }
    case 'Borderless':
      return { family: 'standard', variant: 'borderless' }
    case 'Hidden':
      return { ...DEFAULT_LAYOUT_ID }
    case 'Standard':
    default:
      return { ...DEFAULT_LAYOUT_ID }
  }
}

export function layoutToLegacyMode(layout: LayoutId): Exclude<CardLayoutMode, 'Hidden'> {
  const normalized = normalizeLayout(layout)
  if (normalized.family === 'spell' && normalized.variant === 'saga') return 'Saga'
  if (normalized.family === 'standard' && normalized.variant === 'saga-creature') return 'Saga Creature'
  if (normalized.family === 'spell' && normalized.variant === 'class') return 'Class'
  if (normalized.family === 'battle') return 'Standard'
  if (normalized.family === 'prepared') return 'Standard'
  if (normalized.family === 'planeswalker' && normalized.variant === 'full-art') return 'Full Art'
  if (normalized.family === 'planeswalker' && normalized.variant === 'borderless') return 'Borderless'
  if (normalized.family === 'planeswalker') return 'Standard'
  if (normalized.family === 'standard' && normalized.variant === 'full-art') return 'Full Art'
  if (normalized.family === 'standard' && normalized.variant === 'borderless') return 'Borderless'
  if (normalized.family === 'land' && normalized.variant === 'full-art') return 'Full Art'
  if (normalized.family === 'land' && normalized.variant === 'borderless') return 'Borderless'
  if (normalized.family === 'land') return 'Land'
  if (normalized.family === 'pkmn') return 'Standard'
  if (normalized.family === 'space-gothic') return 'Standard'
  return 'Standard'
}
