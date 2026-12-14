import type { CardLayoutMode } from './geometryAuthority'
import {
  BLEED_PX,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  getPreModernLayoutVerticalShiftPx,
  getStandardLayoutGeometry,
} from './geometryAuthority'
import { buildSpellPreModernStageRects } from './spellPreModernLayoutAuthority'
import { buildModernDummyStageRects } from './modernDummyLayoutAuthority'
import { buildPlaneswalkerModernV2StageRects } from './planeswalkerModernV2LayoutAuthority'
import { buildPkmnBasicLandStageRects, buildPkmnStageRects } from './pkmnLayoutAuthority'
import { isPkmnBasicLandFrameVariantId } from '../data/pkmnFrameOptions'
import {
  buildSpaceGothicStageRects,
  spaceGothicVariantHasPtPocket,
} from './spaceGothicLayoutAuthority'
import { SPACE_GOTHIC_FRAME_OPTIONS } from '../data/spaceGothicFrameOptions'
import {
  getPreModernFixedTextBoxTypeLineRect,
  getPreModernRaisedPtBoxInnerRect,
  getPreModernTextBoxInnerRect,
} from './preModernTextBoxAuthority'
import {
  getBattleArtRect,
  getBattleCollectorRect,
  getBattleDefenseRect,
  getBattleNameRect,
  getBattleRulesRect,
  getBattleTypeRect,
} from './battleLayoutAuthority'
import {
  getPreparedRulesRect,
  PREPARED_PANEL_BOTTOM_EXTEND_PX,
} from './preparedLayoutAuthority'
import {
  BATTLE_REGULAR_RECIPE,
  buildRecipeCoreStageRects,
  buildRecipeExtensionStageRects,
  CLASS_REGULAR_RECIPE,
  PREPARED_REGULAR_RECIPE,
  SAGA_CREATURE_RECIPE,
  SAGA_REGULAR_RECIPE,
} from './recipes/layoutRecipeAuthority'
import type { LayoutContract, LayoutFamilyRegionExtensions } from './layoutContract'
import { hasRequiredCoreRegions, normalizeLayoutContract } from './layoutContract'
import type { LayoutRegionRect } from './layoutContract'
import type { LayoutFamily, LayoutId, LayoutVariant } from './layoutTaxonomy'
import { PKMN_FRAME_OPTIONS } from '../data/pkmnFrameOptions'
import {
  isBattleLayout,
  getInnerBorderStageRect,
  layoutCompatibility,
  layoutFromLegacyMode,
  layoutToLegacyMode,
  normalizeLayout,
  isVariantCompatible,
  resolveRequestedLayoutSwitch,
} from './layoutTaxonomy'

function shiftNormalizedRectUp(rect: LayoutRegionRect, shiftPx: number): LayoutRegionRect {
  return { ...rect, top: rect.top - shiftPx / STAGE_HEIGHT }
}

function shiftFamilyExtensionValue(
  value: LayoutRegionRect | readonly LayoutRegionRect[],
  shiftPx: number,
): LayoutRegionRect | readonly LayoutRegionRect[] {
  if (Array.isArray(value)) {
    return value.map((r) => shiftNormalizedRectUp(r, shiftPx))
  }
  const rect = value as LayoutRegionRect
  return shiftNormalizedRectUp(rect, shiftPx)
}

function shiftLayoutContractRegionsUp(contract: LayoutContract, shiftPx: number): LayoutContract {
  if (shiftPx <= 0) return contract
  const { regions, familyExtensions } = contract
  const shiftedExtensions = familyExtensions
    ? (Object.fromEntries(
        Object.entries(familyExtensions).map(([key, value]) => [key, shiftFamilyExtensionValue(value, shiftPx)]),
      ) as LayoutFamilyRegionExtensions)
    : undefined
  return {
    ...contract,
    regions: {
      ...regions,
      nameBar: shiftNormalizedRectUp(regions.nameBar, shiftPx),
      art: shiftNormalizedRectUp(regions.art, shiftPx),
      typeLine: shiftNormalizedRectUp(regions.typeLine, shiftPx),
      rulesText: shiftNormalizedRectUp(regions.rulesText, shiftPx),
      metadataStrip: shiftNormalizedRectUp(regions.metadataStrip, shiftPx),
      lowerRight: regions.lowerRight
        ? { ...regions.lowerRight, rect: shiftNormalizedRectUp(regions.lowerRight.rect, shiftPx) }
        : undefined,
    },
    familyExtensions: shiftedExtensions,
  }
}

/** Pre-Modern layouts hide name/type plates and hologram; text and symbols still render. */
function buildPreModernContractFromModern(modern: LayoutContract, family: LayoutId['family']): LayoutContract {
  const withFlags = normalizeLayoutContract({
    ...modern,
    id: { family, variant: 'pre-modern' },
    capabilities: {
      ...modern.capabilities,
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsHologramSeal: false,
      supportsPowerToughnessBox: false,
      supportsPreModernFooterLayout: true,
    },
  })
  return shiftLayoutContractRegionsUp(withFlags, getPreModernLayoutVerticalShiftPx())
}

type PreModernSpellStyleOptions = {
  /** Standard / Pre-Modern uses the raised P/T box instead of inline footer P/T text. */
  supportsPowerToughnessBox?: boolean
}

/** Spell / Pre-Modern — parchment panel + shared pre-modern face geometry. */
function buildPreModernSpellStyleContract(
  family: LayoutId['family'],
  modern: LayoutContract,
): LayoutContract {
  const base = buildPreModernContractFromModern(modern, family)
  const rects = buildSpellPreModernStageRects()
  return normalizeLayoutContract({
    ...base,
    familyExtensions: undefined,
    regions: {
      ...base.regions,
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      art: pxRectToNormalizedRect(rects.art),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
    },
    capabilities: {
      ...base.capabilities,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      supportsSpellTextBoxPanel: true,
      supportsPreModernFaceLayout: true,
      supportsPreModernTextBoxFrame: false,
      supportsPreModernInlinePowerToughness: false,
      supportsLandSecondaryArtInRulesRegion: false,
    },
  })
}

/** Standard / Land Pre-Modern — shared face geometry + fixed art-style rules text box. */
function buildStandardLandPreModernContract(
  family: 'standard' | 'land',
  modern: LayoutContract,
  options: PreModernSpellStyleOptions = {},
): LayoutContract {
  const base = buildPreModernContractFromModern(modern, family)
  const faceRects = buildSpellPreModernStageRects()
  const textInner = getPreModernTextBoxInnerRect()
  const typeLine = getPreModernFixedTextBoxTypeLineRect(faceRects.typeLine)
  const enablePtBox = options.supportsPowerToughnessBox === true
  const raisedPtInner = enablePtBox && family === 'standard' ? getPreModernRaisedPtBoxInnerRect() : null
  return normalizeLayoutContract({
    ...base,
    familyExtensions: undefined,
    regions: {
      ...base.regions,
      nameBar: pxRectToNormalizedRect(faceRects.nameBar),
      art: pxRectToNormalizedRect(faceRects.art),
      typeLine: pxRectToNormalizedRect(typeLine),
      rulesText: pxRectToNormalizedRect(textInner),
      ...(raisedPtInner
        ? {
            lowerRight: {
              kind: 'powerToughness' as const,
              rect: pxRectToNormalizedRect(raisedPtInner),
            },
          }
        : {}),
    },
    capabilities: {
      ...base.capabilities,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: true,
      supportsPreModernTextBoxFrame: true,
      supportsPreModernInlinePowerToughness: family === 'land' ? false : !enablePtBox,
      supportsLandSecondaryArtInRulesRegion: false,
      supportsPowerToughnessBox: family === 'land' ? false : enablePtBox,
    },
  })
}

export function serializeLayoutId(layout: LayoutId): string {
  const normalized = normalizeLayout(layout)
  return `${normalized.family}::${normalized.variant}`
}

type RuntimeLayoutInput = {
  currentLayout?: CardLayoutMode
  cardData?: {
    layout?: Partial<LayoutId> | null
  } | null
}

export function deserializeLayoutId(key: string): LayoutId | null {
  if (typeof key !== 'string' || !key.includes('::')) return null
  const [family, variant] = key.split('::')
  const normalized = normalizeLayout({
    family: family as LayoutFamily,
    variant: variant as LayoutVariant,
  })
  if (!isVariantCompatible(normalized.family, normalized.variant)) return null
  return normalized
}

function pxRectToNormalizedRect(rect: { x: number; y: number; width: number; height: number }) {
  return {
    left: rect.x / STAGE_WIDTH,
    top: rect.y / STAGE_HEIGHT,
    width: rect.width / STAGE_WIDTH,
    height: rect.height / STAGE_HEIGHT,
  }
}

function normalizedToStageRect(rect: { left: number; top: number; width: number; height: number }) {
  return {
    x: Math.round(rect.left * STAGE_WIDTH),
    y: Math.round(rect.top * STAGE_HEIGHT),
    width: Math.round(rect.width * STAGE_WIDTH),
    height: Math.round(rect.height * STAGE_HEIGHT),
  }
}

export function layoutRegionToStageRect(rect: { left: number; top: number; width: number; height: number }) {
  return normalizedToStageRect(rect)
}

function extensionValueToStageRect(value: LayoutFamilyRegionExtensions[string]) {
  if (value && typeof value === 'object' && 'left' in value) {
    return normalizedToStageRect(value)
  }
  return (value as readonly { left: number; top: number; width: number; height: number }[]).map((r) =>
    normalizedToStageRect(r),
  )
}

function buildStandardClassicModernTemplate(): LayoutContract {
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    id: { family: 'standard', variant: 'modern' },
    regions: {
      art: pxRectToNormalizedRect({
        x: standard.artInnerX,
        y: standard.artInnerY,
        width: standard.artInnerW,
        height: standard.artInnerH,
      }),
      nameBar: pxRectToNormalizedRect({
        x: standard.nameInnerX,
        y: standard.nameInnerY,
        width: standard.nameInnerW,
        height: standard.nameInnerH,
      }),
      typeLine: pxRectToNormalizedRect({
        x: standard.typeInnerX,
        y: standard.typeInnerY,
        width: standard.typeInnerW,
        height: standard.typeInnerH,
      }),
      rulesText: pxRectToNormalizedRect({
        x: standard.rulesInnerX,
        y: standard.rulesInnerY,
        width: standard.rulesInnerW,
        height: standard.rulesInnerH,
      }),
      metadataStrip: pxRectToNormalizedRect({
        x: standard.bottomInfoX,
        y: standard.bottomInfoY,
        width: standard.bottomInfoW,
        height: standard.bottomInfoH,
      }),
      lowerRight: {
        kind: 'powerToughness',
        rect: pxRectToNormalizedRect({
          x: standard.ptInnerX,
          y: standard.ptInnerY,
          width: standard.ptInnerW,
          height: standard.ptInnerH,
        }),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: true,
      supportsMetadataStrip: true,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: false,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

/**
 * Standard / Modern — Card Conjurer M15 Regular LayoutRecipe regions
 * (`buildModernDummyStageRects` → recipe trim-norm + bleed). Procedural chrome.
 */
function buildStandardModernContract(): LayoutContract {
  const template = buildStandardClassicModernTemplate()
  const rects = buildModernDummyStageRects()
  return normalizeLayoutContract({
    ...template,
    id: { family: 'standard', variant: 'modern' },
    familyExtensions: undefined,
    regions: {
      ...template.regions,
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      art: pxRectToNormalizedRect(rects.art),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      lowerRight: {
        kind: 'powerToughness',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      ...template.capabilities,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: false,
      supportsPreModernTextBoxFrame: true,
      supportsPreModernFooterLayout: false,
      supportsPreModernInlinePowerToughness: false,
      supportsModernDummyLayout: true,
      supportsPowerToughnessBox: true,
      supportsNamePlateBox: true,
      supportsTypeLineBox: true,
      supportsHologramSeal: true,
      supportsMetadataStrip: true,
    },
  })
}

/** Standard / Station Artifact — copy of Standard / Modern seating + capabilities. */
function buildStandardStationArtifactContract(): LayoutContract {
  const modern = buildStandardModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'standard', variant: 'station-artifact' },
  })
}

/** Standard / Borderless — Standard / Modern chrome with full-bleed art (no inner border). */
function buildStandardBorderlessContract(): LayoutContract {
  const modern = buildStandardModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'standard', variant: 'borderless' },
    regions: {
      ...modern.regions,
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
    },
    bleedBehavior: 'edge-to-bleed',
  })
}

/** Standard / Pre-Modern — pre-modern face + fixed rules text box + raised P/T chrome box. */
function buildStandardPreModernContract(): LayoutContract {
  return buildStandardLandPreModernContract('standard', buildStandardClassicModernTemplate(), {
    supportsPowerToughnessBox: true,
  })
}

function buildStandardFullArtContract(): LayoutContract {
  const modern = buildStandardModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'standard', variant: 'full-art' },
    regions: {
      ...modern.regions,
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
      supportsFloatingTextTreatment: true,
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
    },
    bleedBehavior: 'edge-to-bleed',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

function buildClassicModernTemplate(): LayoutContract {
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    id: { family: 'land', variant: 'modern' },
    regions: {
      art: pxRectToNormalizedRect({
        x: standard.artInnerX,
        y: standard.artInnerY,
        width: standard.artInnerW,
        height: standard.artInnerH,
      }),
      nameBar: pxRectToNormalizedRect({
        x: standard.nameInnerX,
        y: standard.nameInnerY,
        width: standard.nameInnerW,
        height: standard.nameInnerH,
      }),
      typeLine: pxRectToNormalizedRect({
        x: standard.typeInnerX,
        y: standard.typeInnerY,
        width: standard.typeInnerW,
        height: standard.typeInnerH,
      }),
      rulesText: pxRectToNormalizedRect({
        x: standard.rulesInnerX,
        y: standard.rulesInnerY,
        width: standard.rulesInnerW,
        height: standard.rulesInnerH,
      }),
      metadataStrip: pxRectToNormalizedRect({
        x: standard.bottomInfoX,
        y: standard.bottomInfoY,
        width: standard.bottomInfoW,
        height: standard.bottomInfoH,
      }),
      lowerRight: {
        kind: 'powerToughness',
        rect: pxRectToNormalizedRect({
          x: standard.ptInnerX,
          y: standard.ptInnerY,
          width: standard.ptInnerW,
          height: standard.ptInnerH,
        }),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: true,
      supportsMetadataStrip: true,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: false,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

/**
 * Land / Modern — same M15 Regular recipe seating as Standard / Modern
 * (shared `buildModernDummyStageRects`); no P/T box.
 */
function buildLandModernContract(): LayoutContract {
  const template = buildClassicModernTemplate()
  const rects = buildModernDummyStageRects()
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    ...template,
    id: { family: 'land', variant: 'modern' },
    familyExtensions: undefined,
    regions: {
      ...template.regions,
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      art: pxRectToNormalizedRect(rects.art),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      lowerRight: {
        kind: 'functionalZone',
        rect: pxRectToNormalizedRect({
          x: standard.ptInnerX,
          y: standard.ptInnerY,
          width: standard.ptInnerW,
          height: standard.ptInnerH,
        }),
      },
    },
    capabilities: {
      ...template.capabilities,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: false,
      supportsPreModernTextBoxFrame: true,
      supportsPreModernFooterLayout: false,
      supportsPreModernInlinePowerToughness: false,
      supportsModernDummyLayout: true,
      supportsPowerToughnessBox: false,
      supportsNamePlateBox: true,
      supportsTypeLineBox: true,
      supportsHologramSeal: true,
      supportsMetadataStrip: true,
    },
  })
}

/** Land / Station Land — copy of Land / Modern seating + capabilities. */
function buildPlayAidContract(
  variant: 'token' | 'token-short' | 'token-textless' | 'emblem' | 'helper-card',
): LayoutContract {
  const base = buildStandardModernContract()
  const type = layoutRegionToStageRect(base.regions.typeLine)
  const art = layoutRegionToStageRect(base.regions.art)
  const rules = layoutRegionToStageRect(base.regions.rulesText)
  const fullArt = variant === 'token-textless'
  const short = variant === 'token-short'
  const emblem = variant === 'emblem'
  const mat = getInnerBorderStageRect({ family: 'standard', variant }, getStandardLayoutGeometry())
  const helper = variant === 'helper-card'
  const emblemPanel = { x: mat.innerX + 44, width: mat.innerW - 88 }
  const addedArtHeight = fullArt ? rules.height - 115 : short ? Math.round(rules.height * 0.48) : emblem ? Math.round(rules.height * 0.32) : 0
  return normalizeLayoutContract({
    ...base,
    id: { family: 'standard', variant },
    regions: {
      ...base.regions,
      art: pxRectToNormalizedRect(emblem
        ? { x: mat.innerX, y: mat.innerY, width: mat.innerW, height: mat.innerH }
        : { ...art, height: helper ? 1 : art.height + addedArtHeight }),
      typeLine: pxRectToNormalizedRect({ ...type, y: type.y + addedArtHeight, ...(emblem ? emblemPanel : {}) }),
      rulesText: helper
        ? pxRectToNormalizedRect({ ...rules, y: art.y + 240, height: rules.y + rules.height - art.y - 240 })
        : pxRectToNormalizedRect({ ...rules, y: rules.y + addedArtHeight, height: rules.height - addedArtHeight,
            ...(emblem ? { ...emblemPanel, y: type.y + type.height + addedArtHeight + 12,
              height: rules.y + rules.height - (type.y + type.height + addedArtHeight + 12) - 12 } : {}) }),
    },
    capabilities: {
      ...base.capabilities,
      supportsPowerToughnessBox: variant === 'token' || fullArt || variant === 'token-short',
      supportsHologramSeal: emblem,
      supportsFlavorText: !fullArt && !helper,
      supportsTypeLineBox: !helper,
      supportsNamePlateBox: !helper,
      suppressNameBarTextRendering: helper,
      supportsPreModernTextBoxFrame: false,
      supportsRulesTextBoxTexture: !fullArt,
      suppressNameBarManaCostRendering: true,
      suppressTypeLineTextRendering: helper,
      suppressRulesTextRendering: fullArt,
    },
  })
}

function buildExtendedArtContract(base: LayoutContract): LayoutContract {
  const art = layoutRegionToStageRect(base.regions.art)
  const margin = BLEED_PX + 20
  return normalizeLayoutContract({
    ...base,
    id: { family: base.id.family, variant: 'extended-art' },
    regions: {
      ...base.regions,
      art: pxRectToNormalizedRect({ ...art, x: margin, width: STAGE_WIDTH - 2 * margin }),
    },
  })
}

function buildFramedBasicLandContract(): LayoutContract {
  const base = buildLandModernContract()
  const typeLine = layoutRegionToStageRect(base.regions.typeLine)
  const art = layoutRegionToStageRect(base.regions.art)
  const footer = layoutRegionToStageRect(base.regions.metadataStrip)
  const typeY = footer.y - typeLine.height - 75
  return normalizeLayoutContract({
    ...base,
    id: { family: 'land', variant: 'framed-full-art' },
    regions: {
      ...base.regions,
      art: pxRectToNormalizedRect({ ...art, height: typeY - art.y }),
      typeLine: pxRectToNormalizedRect({ ...typeLine, y: typeY }),
    },
    capabilities: {
      ...base.capabilities,
      supportsFlavorText: false,
      supportsHologramSeal: false,
      supportsPreModernTextBoxFrame: false,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      suppressRulesTextRendering: true,
      suppressTypeLineTextRendering: true,
    },
  })
}

function buildLandStationLandContract(): LayoutContract {
  const modern = buildLandModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'land', variant: 'station-land' },
  })
}

/** Land / Borderless — Land / Modern chrome with full-bleed art (no inner border). */
function buildLandBorderlessContract(): LayoutContract {
  const modern = buildLandModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'land', variant: 'borderless' },
    regions: {
      ...modern.regions,
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
    },
    bleedBehavior: 'edge-to-bleed',
  })
}

/** Land / Pre-Modern — pre-modern face + fixed rules text box (no P/T). */
function buildLandPreModernContractFromTemplate(modern: LayoutContract): LayoutContract {
  return buildStandardLandPreModernContract('land', modern)
}

function buildLandPreModernContract(): LayoutContract {
  return buildLandPreModernContractFromTemplate(buildClassicModernTemplate())
}

/** Planeswalker / Modern — Standard / Modern geometry; starting loyalty + ability rows. */
function buildPlaneswalkerModernContract(): LayoutContract {
  const modern = buildStandardModernContract()
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'planeswalker', variant: 'modern' },
    regions: {
      ...modern.regions,
      lowerRight: {
        kind: 'functionalZone',
        rect: pxRectToNormalizedRect({
          x: standard.ptInnerX,
          y: standard.ptInnerY,
          width: standard.ptInnerW,
          height: standard.ptInnerH,
        }),
      },
    },
    capabilities: {
      ...modern.capabilities,
      supportsPowerToughnessBox: false,
      supportsStartingLoyaltyBox: true,
      supportsPlaneswalkerAbilities: true,
      supportsFlavorText: true,
    },
  })
}

/** Planeswalker / Modern V2 — bowed art, right-offset narrower rules box, badge gutter. */
function buildPlaneswalkerModernV2Contract(): LayoutContract {
  const modern = buildPlaneswalkerModernContract()
  const rects = buildPlaneswalkerModernV2StageRects()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'planeswalker', variant: 'modern-v2' },
    familyExtensions: undefined,
    regions: {
      ...modern.regions,
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      art: pxRectToNormalizedRect(rects.art),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      lowerRight: {
        kind: 'functionalZone',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      ...modern.capabilities,
      supportsPlaneswalkerModernV2Layout: true,
      supportsModernDummyLayout: false,
      supportsPreModernTextBoxFrame: false,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
    },
  })
}

/** Planeswalker / Borderless — Modern chrome with full-bleed art; starting loyalty + ability rows. */
function buildPlaneswalkerBorderlessContract(): LayoutContract {
  const modern = buildPlaneswalkerModernContract()
  const stage = buildPlaneswalkerModernV2StageRects()
  const rules = layoutRegionToStageRect(modern.regions.rulesText)
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'planeswalker', variant: 'borderless' },
    regions: {
      ...modern.regions,
      typeLine: pxRectToNormalizedRect(stage.typeLine),
      rulesText: pxRectToNormalizedRect({ ...rules, y: stage.rulesText.y,
        height: rules.y + rules.height - stage.rulesText.y }),

      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
      supportsPreModernTextBoxFrame: false,
    },
    bleedBehavior: 'edge-to-bleed',
  })
}

/** Planeswalker / Full Art — full-bleed art, floating text; starting loyalty + ability rows. */
function buildPlaneswalkerFullArtContract(): LayoutContract {
  const modern = buildPlaneswalkerModernContract()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'planeswalker', variant: 'full-art' },
    regions: {
      ...modern.regions,
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
      supportsFloatingTextTreatment: true,
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
      supportsPowerToughnessBox: false,
      supportsStartingLoyaltyBox: true,
      supportsPlaneswalkerAbilities: true,
      supportsFlavorText: true,
    },
    bleedBehavior: 'edge-to-bleed',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

/** Planeswalker / Pre-Modern — old-border face + recessed rules box; loyalty shield + ability rows. */
function buildPlaneswalkerPreModernContract(): LayoutContract {
  const base = buildPreModernContractFromModern(buildPlaneswalkerModernContract(), 'planeswalker')
  const faceRects = buildSpellPreModernStageRects()
  const textInner = getPreModernTextBoxInnerRect()
  const typeLine = getPreModernFixedTextBoxTypeLineRect(faceRects.typeLine)
  return normalizeLayoutContract({
    ...base,
    familyExtensions: undefined,
    regions: {
      ...base.regions,
      nameBar: pxRectToNormalizedRect(faceRects.nameBar),
      art: pxRectToNormalizedRect(faceRects.art),
      typeLine: pxRectToNormalizedRect(typeLine),
      rulesText: pxRectToNormalizedRect(textInner),
    },
    capabilities: {
      ...base.capabilities,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: true,
      supportsPreModernTextBoxFrame: true,
      supportsPreModernInlinePowerToughness: false,
      supportsModernDummyLayout: false,
      supportsPowerToughnessBox: false,
      supportsStartingLoyaltyBox: true,
      supportsPlaneswalkerAbilities: true,
      supportsFlavorText: true,
    },
  })
}

/** Land / Full Art — full-bleed art, mana circle, name plate; rules text suppressed on card. */
function buildLandFullArtContract(): LayoutContract {
  const modern = buildLandModernContract()
  const floatingFullArtBase = normalizeLayoutContract({
    ...modern,
    id: { family: 'land', variant: 'full-art' },
    regions: {
      ...modern.regions,
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
    },
    capabilities: {
      ...modern.capabilities,
      supportsEdgeToBleedArt: true,
      supportsFloatingTextTreatment: true,
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
    },
    bleedBehavior: 'edge-to-bleed',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
  const lr = floatingFullArtBase.regions.lowerRight
  const geom = getStandardLayoutGeometry()
  const rulesBottom = geom.rulesInnerY + geom.rulesInnerH
  const nameTop = rulesBottom - geom.nameInnerH
  return normalizeLayoutContract({
    ...floatingFullArtBase,
    id: { family: 'land', variant: 'full-art' },
    regions: {
      art: pxRectToNormalizedRect({
        x: 0,
        y: 0,
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
      }),
      nameBar: pxRectToNormalizedRect({
        x: geom.nameInnerX,
        y: nameTop,
        width: geom.nameInnerW,
        height: geom.nameInnerH,
      }),
      typeLine: pxRectToNormalizedRect({
        x: geom.typeInnerX,
        y: geom.typeInnerY,
        width: geom.typeInnerW,
        height: geom.typeInnerH,
      }),
      rulesText: pxRectToNormalizedRect({
        x: geom.rulesInnerX,
        y: geom.rulesInnerY,
        width: geom.rulesInnerW,
        height: geom.rulesInnerH,
      }),
      metadataStrip: pxRectToNormalizedRect({
        x: geom.bottomInfoX,
        y: geom.bottomInfoY,
        width: geom.bottomInfoW,
        height: geom.bottomInfoH,
      }),
      lowerRight:
        lr != null
          ? { kind: 'functionalZone', rect: lr.rect }
          : undefined,
    },
    capabilities: {
      ...floatingFullArtBase.capabilities,
      supportsFloatingTextTreatment: false,
      supportsModernDummyLayout: false,
      supportsNamePlateBox: true,
      supportsTypeLineBox: false,
      supportsRulesTextBoxFrame: false,
      supportsPowerToughnessBox: false,
      supportsLandSecondaryArtInRulesRegion: false,
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
      suppressNameBarManaCostRendering: true,
      useLandFullArtManaCircle: true,
      suppressRulesTextRendering: true,
    },
  })
}

function buildSpellStandardContract(): LayoutContract {
  const standard = getStandardLayoutGeometry()
  const rects = buildModernDummyStageRects()
  return normalizeLayoutContract({
    id: { family: 'spell', variant: 'modern' },
    regions: {
      art: pxRectToNormalizedRect(rects.art),
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      metadataStrip: pxRectToNormalizedRect({
        x: standard.bottomInfoX,
        y: standard.bottomInfoY,
        width: standard.bottomInfoW,
        height: standard.bottomInfoH,
      }),
      lowerRight: {
        kind: 'functionalZone',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: false,
      supportsMetadataStrip: true,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: false,
      supportsNamePlateBox: true,
      supportsTypeLineBox: true,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: true,
      supportsPreModernTextBoxFrame: true,
      supportsModernDummyLayout: true,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

/** Pre-Modern spell — parchment panel replaces rules-text box frame. */
function buildSpellPreModernContract(): LayoutContract {
  return buildPreModernSpellStyleContract('spell', buildSpellStandardContract())
}

function recipeExtensionsToFamilyExtensions(
  recipe:
    | typeof SAGA_REGULAR_RECIPE
    | typeof CLASS_REGULAR_RECIPE
    | typeof SAGA_CREATURE_RECIPE
    | typeof BATTLE_REGULAR_RECIPE
    | typeof PREPARED_REGULAR_RECIPE,
): LayoutFamilyRegionExtensions | undefined {
  const ext = buildRecipeExtensionStageRects(recipe)
  if (!ext) return undefined
  return Object.fromEntries(
    Object.entries(ext).map(([key, rect]) => [key, pxRectToNormalizedRect(rect)]),
  ) as LayoutFamilyRegionExtensions
}

function buildRecipeDrivenSpellSpecialContract(
  id: LayoutId,
  recipe: typeof SAGA_REGULAR_RECIPE | typeof CLASS_REGULAR_RECIPE,
): LayoutContract {
  const rects = buildRecipeCoreStageRects(recipe)
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    id,
    regions: {
      art: pxRectToNormalizedRect(rects.art),
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      metadataStrip: pxRectToNormalizedRect({
        x: standard.bottomInfoX,
        y: standard.bottomInfoY,
        width: standard.bottomInfoW,
        height: standard.bottomInfoH,
      }),
      lowerRight: {
        kind: 'functionalZone',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: false,
      supportsMetadataStrip: true,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: true,
      supportsNamePlateBox: true,
      supportsTypeLineBox: true,
      supportsHologramSeal: true,
      supportsRulesTextBoxFrame: false,
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
      supportsModernDummyLayout: false,
      supportsSagaClassChrome: true,
      /** Chapter/level copy is drawn by SagaClassChromeLayer. */
      suppressRulesTextRendering: true,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
    familyExtensions: recipeExtensionsToFamilyExtensions(recipe),
  })
}

function buildSagaStandardContract(): LayoutContract {
  return buildRecipeDrivenSpellSpecialContract(
    { family: 'spell', variant: 'saga' },
    SAGA_REGULAR_RECIPE,
  )
}

function buildClassStandardContract(): LayoutContract {
  return buildRecipeDrivenSpellSpecialContract(
    { family: 'spell', variant: 'class' },
    CLASS_REGULAR_RECIPE,
  )
}

/** Standard / Saga Creature — reminder strip + split + creature rules + P/T. */
function buildSagaCreatureContract(): LayoutContract {
  const rects = buildRecipeCoreStageRects(SAGA_CREATURE_RECIPE)
  const standard = getStandardLayoutGeometry()
  return normalizeLayoutContract({
    id: { family: 'standard', variant: 'saga-creature' },
    regions: {
      art: pxRectToNormalizedRect(rects.art),
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      metadataStrip: pxRectToNormalizedRect({
        x: standard.bottomInfoX,
        y: standard.bottomInfoY,
        width: standard.bottomInfoW,
        height: standard.bottomInfoH,
      }),
      lowerRight: {
        kind: 'powerToughness',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: true,
      supportsMetadataStrip: true,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: true,
      supportsNamePlateBox: true,
      supportsTypeLineBox: true,
      supportsHologramSeal: false,
      supportsRulesTextBoxFrame: true,
      supportsRulesTextBoxTexture: true,
      supportsPreModernTextBoxFrame: false,
      /** Contract P/T slot (same path as Standard Modern). */
      supportsModernDummyLayout: true,
      supportsSagaClassChrome: true,
      /** Creature rules render in the rules box; chapters drawn by chrome. */
      suppressRulesTextRendering: false,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
    familyExtensions: recipeExtensionsToFamilyExtensions(SAGA_CREATURE_RECIPE),
  })
}

/** Prepared Creatures — Standard Modern top + split rules / mini-spell chrome. */
function buildPreparedModernContract(variant: 'modern' | 'adventure' = 'modern'): LayoutContract {
  const modern = buildStandardModernContract()
  const preparedRules = getPreparedRulesRect()
  const pt = modern.regions.lowerRight
  /** Keep P/T seated on the extended column bottom-right corner. */
  const ptRect = pt?.rect
    ? {
        ...pt.rect,
        top: pt.rect.top + PREPARED_PANEL_BOTTOM_EXTEND_PX / STAGE_HEIGHT,
      }
    : undefined
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'prepared', variant },
    regions: {
      ...modern.regions,
      rulesText: pxRectToNormalizedRect(preparedRules),
      lowerRight:
        pt && ptRect
          ? {
              kind: pt.kind,
              rect: ptRect,
            }
          : pt,
    },
    capabilities: {
      ...modern.capabilities,
      supportsPreparedChrome: true,
      /** Left/right split copy is drawn by PreparedChromeLayer. */
      suppressRulesTextRendering: true,
      supportsFlavorText: true,
      supportsPowerToughnessBox: true,
      supportsModernDummyLayout: true,
      /** Chrome owns the split rules surfaces; skip monolithic panel/texture. */
      supportsRulesTextBoxTexture: false,
      supportsPreModernTextBoxFrame: false,
      supportsRulesTextBoxFrame: false,
    },
    familyExtensions: recipeExtensionsToFamilyExtensions(PREPARED_REGULAR_RECIPE),
  })
}

/**
 * Battle / Siege — landscape outer/art (rotated Modern aperture) + Zendikar MotM plate seats.
 * Art clip from getBattleArtRect at draw time; plates/collector from Zendikar measure.
 */
function buildBattleModernContract(): LayoutContract {
  const modern = buildStandardModernContract()
  const art = getBattleArtRect()
  return normalizeLayoutContract({
    ...modern,
    id: { family: 'battle', variant: 'modern' },
    regions: {
      ...modern.regions,
      /** Keep drawn art = current landscape aperture (do not retune with plate pass). */
      art: pxRectToNormalizedRect(art),
      nameBar: pxRectToNormalizedRect(getBattleNameRect()),
      typeLine: pxRectToNormalizedRect(getBattleTypeRect()),
      rulesText: pxRectToNormalizedRect(getBattleRulesRect()),
      metadataStrip: pxRectToNormalizedRect(getBattleCollectorRect()),
      lowerRight: {
        kind: 'powerToughness',
        rect: pxRectToNormalizedRect(getBattleDefenseRect()),
      },
    },
    capabilities: {
      ...modern.capabilities,
      supportsBattleChrome: false,
      /** Landscape stage so 90° CW outer border + art are not clipped by portrait 1650×2250. */
      usesLandscapeStage: true,
      supportsMetadataStrip: true,
      supportsPowerToughnessBox: true,
      /** Keep MotM parchment Rules Text Box (Frame options) like Standard/Modern. */
      supportsPreModernTextBoxFrame: true,
      supportsRulesTextBoxTexture: true,
    },
    familyExtensions: undefined,
  })
}

/** PKMN — static pre-made frame; variant id is the color or basic-land name. */
function buildPkmnContract(variant: LayoutVariant): LayoutContract {
  const basicLand = isPkmnBasicLandFrameVariantId(variant)
  const rects = basicLand ? buildPkmnBasicLandStageRects() : buildPkmnStageRects()
  return normalizeLayoutContract({
    id: { family: 'pkmn', variant },
    regions: {
      art: pxRectToNormalizedRect(rects.art),
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      metadataStrip: pxRectToNormalizedRect(rects.metadataStrip),
      lowerRight: {
        kind: basicLand ? 'functionalZone' : 'powerToughness',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      supportsFlavorText: !basicLand,
      supportsPowerToughnessBox: !basicLand,
      supportsMetadataStrip: !basicLand,
      supportsEdgeToBleedArt: false,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: false,
      supportsLandSecondaryArtInRulesRegion: false,
      supportsRulesTextBoxTexture: false,
      suppressNameBarManaCostRendering: basicLand,
      suppressNameBarTextRendering: basicLand,
      suppressTypeLineTextRendering: basicLand,
      useLandFullArtManaCircle: false,
      suppressRulesTextRendering: basicLand,
      /** Frame PNG includes plates — no procedural raised chrome / identity recolor. */
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsHologramSeal: false,
      supportsPreModernFooterLayout: false,
      supportsRulesTextBoxFrame: false,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: false,
      supportsPreModernTextBoxFrame: false,
      supportsPreModernInlinePowerToughness: false,
      supportsModernDummyLayout: false,
      supportsStartingLoyaltyBox: false,
      supportsPlaneswalkerAbilities: false,
      supportsPlaneswalkerModernV2Layout: false,
      /** Land PNGs are print-as-is — frame image only. */
      printOnlyStaticFrame: basicLand,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

/** Space Gothic — ornate static PNG chrome; seats map to cream plate holes. */
function buildSpaceGothicContract(variant: LayoutVariant): LayoutContract {
  const hasPt = spaceGothicVariantHasPtPocket(variant)
  const rects = buildSpaceGothicStageRects(variant)
  return normalizeLayoutContract({
    id: { family: 'space-gothic', variant },
    regions: {
      art: pxRectToNormalizedRect(rects.art),
      nameBar: pxRectToNormalizedRect(rects.nameBar),
      typeLine: pxRectToNormalizedRect(rects.typeLine),
      rulesText: pxRectToNormalizedRect(rects.rulesText),
      metadataStrip: pxRectToNormalizedRect(rects.metadataStrip),
      lowerRight: {
        kind: hasPt ? 'powerToughness' : 'functionalZone',
        rect: pxRectToNormalizedRect(rects.lowerRight),
      },
    },
    capabilities: {
      supportsFlavorText: true,
      supportsPowerToughnessBox: hasPt,
      supportsMetadataStrip: true,
      /** Full-card art under chrome (no Modern-style inset art window). */
      supportsEdgeToBleedArt: true,
      supportsFloatingTextTreatment: false,
      supportsSecondaryStructuralRegions: false,
      supportsLandSecondaryArtInRulesRegion: false,
      supportsRulesTextBoxTexture: false,
      suppressNameBarManaCostRendering: false,
      suppressNameBarTextRendering: false,
      suppressTypeLineTextRendering: false,
      useLandFullArtManaCircle: false,
      suppressRulesTextRendering: false,
      /** Chrome + cream plates live in the PNG — no procedural raised boxes. */
      supportsNamePlateBox: false,
      supportsTypeLineBox: false,
      supportsHologramSeal: false,
      supportsPreModernFooterLayout: false,
      supportsRulesTextBoxFrame: false,
      supportsSpellTextBoxPanel: false,
      supportsPreModernFaceLayout: false,
      supportsPreModernTextBoxFrame: false,
      supportsPreModernInlinePowerToughness: false,
      supportsModernDummyLayout: false,
      supportsStartingLoyaltyBox: false,
      supportsPlaneswalkerAbilities: false,
      supportsPlaneswalkerModernV2Layout: false,
      printOnlyStaticFrame: false,
    },
    bleedBehavior: 'trim-contained',
    compliance: {
      requiresTrimCompliance: true,
      requiresSafeZoneCompliance: true,
    },
  })
}

const rawContracts: readonly LayoutContract[] = [
  buildStandardModernContract(),
  buildStandardStationArtifactContract(),
  buildExtendedArtContract(buildStandardModernContract()),
  buildExtendedArtContract(buildLandModernContract()),
  buildExtendedArtContract(buildSpellStandardContract()),
  buildFramedBasicLandContract(),
  buildPlayAidContract('token'),
  buildPlayAidContract('token-short'),
  buildPlayAidContract('token-textless'),
  buildPlayAidContract('emblem'),
  buildPlayAidContract('helper-card'),
  normalizeLayoutContract({ ...buildStandardModernContract(), id: { family: 'standard', variant: 'prototype' } }),
  buildStandardBorderlessContract(),
  buildStandardPreModernContract(),
  buildStandardFullArtContract(),
  buildPlaneswalkerModernContract(),
  buildPlaneswalkerModernV2Contract(),
  buildPlaneswalkerBorderlessContract(),
  buildPlaneswalkerFullArtContract(),
  buildPlaneswalkerPreModernContract(),
  buildLandModernContract(),
  buildLandStationLandContract(),
  buildLandPreModernContract(),
  buildLandBorderlessContract(),
  buildLandFullArtContract(),
  buildSpellStandardContract(),
  buildSpellPreModernContract(),
  buildSagaStandardContract(),
  buildClassStandardContract(),
  buildSagaCreatureContract(),
  buildBattleModernContract(),
  buildPreparedModernContract(),
  buildPreparedModernContract('adventure'),
  ...PKMN_FRAME_OPTIONS.map((o) => buildPkmnContract(o.id)),
  ...SPACE_GOTHIC_FRAME_OPTIONS.map((o) => buildSpaceGothicContract(o.id)),
]

const registry = new Map<string, LayoutContract>()

for (const contract of rawContracts) {
  if (!hasRequiredCoreRegions(contract.regions)) {
    throw new Error(`Layout registry error (${serializeLayoutId(contract.id)}): missing required core regions`)
  }
  if (!isVariantCompatible(contract.id.family, contract.id.variant)) {
    throw new Error(`Layout registry error (${serializeLayoutId(contract.id)}): incompatible family/variant`)
  }
  const key = serializeLayoutId(contract.id)
  if (registry.has(key)) {
    throw new Error(`Layout registry error (${key}): duplicate contract key`)
  }
  registry.set(key, contract)
}

export function normalizeLayoutForRegistry(layout: Partial<LayoutId> | null | undefined): LayoutId {
  return normalizeLayout(layout)
}

export function normalizeRequestedLayoutSwitch(
  current: Partial<LayoutId> | null | undefined,
  requested: Partial<LayoutId> | null | undefined,
): LayoutId {
  return resolveRequestedLayoutSwitch(current, requested)
}

export function getActiveLayoutIdFromState(input: RuntimeLayoutInput): LayoutId {
  const fromTaxonomy = normalizeLayout(input?.cardData?.layout ?? null)
  if (hasLayoutContract(fromTaxonomy)) return fromTaxonomy
  return normalizeLayout({ family: 'standard', variant: 'modern' })
}

export function getActiveLayoutContractFromState(input: RuntimeLayoutInput): LayoutContract {
  return getLayoutContract(getActiveLayoutIdFromState(input))
}

export function getActiveLayoutRegionsFromState(input: RuntimeLayoutInput): LayoutContract['regions'] {
  return getActiveLayoutContractFromState(input).regions
}

export function getActiveLayoutCapabilitiesFromState(input: RuntimeLayoutInput): LayoutContract['capabilities'] {
  return getActiveLayoutContractFromState(input).capabilities
}

export function getActiveLayoutFamilyExtensionsFromState(
  input: RuntimeLayoutInput,
): LayoutContract['familyExtensions'] {
  return getActiveLayoutContractFromState(input).familyExtensions
}

export function hasLayoutContract(layout: LayoutId): boolean {
  return registry.has(serializeLayoutId(layout))
}

export function getLayoutContract(layout: LayoutId): LayoutContract {
  const key = serializeLayoutId(layout)
  const contract = registry.get(key)
  if (contract) return contract
  const standardFallback = registry.get(serializeLayoutId({ family: 'standard', variant: 'modern' }))
  if (standardFallback) return standardFallback
  throw new Error(`Unknown layout contract and missing standard fallback: ${key}`)
}

export function getAllLayoutContracts(): readonly LayoutContract[] {
  return Array.from(registry.values())
}

export function getLayoutCompatibilityForFamily(family: LayoutFamily): readonly LayoutVariant[] {
  return layoutCompatibility[family]
}

export function getStandardLayoutContract(): LayoutContract {
  return getLayoutContract({ family: 'standard', variant: 'modern' })
}

export function getStandardArtRegion(): LayoutContract['regions']['art'] {
  return getStandardLayoutContract().regions.art
}

export function getStandardMetadataRegion(): LayoutContract['regions']['metadataStrip'] {
  return getStandardLayoutContract().regions.metadataStrip
}

export function getLayoutArtRegion(layout: LayoutId): LayoutContract['regions']['art'] {
  return getLayoutContract(layout).regions.art
}

export function getLayoutMetadataRegion(layout: LayoutId): LayoutContract['regions']['metadataStrip'] {
  return getLayoutContract(layout).regions.metadataStrip
}

export function getLayoutLowerRightRegion(layout: LayoutId): LayoutContract['regions']['lowerRight'] {
  return getLayoutContract(layout).regions.lowerRight
}

export function getLayoutFamilyExtensions(layout: LayoutId): LayoutContract['familyExtensions'] {
  return getLayoutContract(layout).familyExtensions
}

export function getLayoutFamilyExtensionStageRects(layout: LayoutId): Record<string, ReturnType<typeof extensionValueToStageRect>> {
  const ext = getLayoutFamilyExtensions(layout)
  if (!ext) return {}
  const out: Record<string, ReturnType<typeof extensionValueToStageRect>> = {}
  for (const [key, value] of Object.entries(ext)) {
    out[key] = extensionValueToStageRect(value)
  }
  return out
}

export function getActiveLayoutArtRectFromState(input: RuntimeLayoutInput): {
  x: number
  y: number
  width: number
  height: number
} {
  const layout = normalizeLayout(input?.cardData?.layout ?? null)
  /** Battle art fills the Modern inner-border aperture; plate seats stay M15. */
  if (isBattleLayout(layout)) {
    return getBattleArtRect()
  }
  const art = getActiveLayoutRegionsFromState(input).art
  return normalizedToStageRect(art)
}

export function getLegacyLayoutArtRect(layoutMode: CardLayoutMode): {
  x: number
  y: number
  width: number
  height: number
} {
  return getActiveLayoutArtRectFromState({
    currentLayout: layoutMode,
    cardData: { layout: registryLayoutFromLegacyMode(layoutMode) },
  })
}

export function registryLayoutFromLegacyMode(mode: CardLayoutMode): LayoutId {
  return layoutFromLegacyMode(mode)
}

export function registryLayoutToLegacyMode(layout: LayoutId): Exclude<CardLayoutMode, 'Hidden'> {
  return layoutToLegacyMode(layout)
}
