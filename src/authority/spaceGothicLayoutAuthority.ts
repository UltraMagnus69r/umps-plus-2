/**
 * Space Gothic layout geometry — cream plate holes measured on source PNGs,
 * mapped to an inset frame rectangle that reserves room for collector text.
 *
 * Art is full-card (stage) under chrome — not a Modern-style inset aperture.
 * Name / type / rules / P/T seat into open cream plate areas per variant.
 */
import { BLEED_PX, STAGE_HEIGHT, STAGE_WIDTH, TRIM_HEIGHT, TRIM_WIDTH } from './geometryAuthority'
import {
  getSpaceGothicFrameOption,
  type SpaceGothicFrameVariantId,
} from '../data/spaceGothicFrameOptions'

export type SpaceGothicStageRect = { x: number; y: number; width: number; height: number }

/** Uniform frame scale with a dedicated footer inside the physical trim. */
const FRAME_SCALE = 0.92
export const SPACE_GOTHIC_FRAME_TRIM_RECT: SpaceGothicStageRect = {
  x: BLEED_PX + (TRIM_WIDTH * (1 - FRAME_SCALE)) / 2,
  y: BLEED_PX + 30,
  width: TRIM_WIDTH * FRAME_SCALE,
  height: TRIM_HEIGHT * FRAME_SCALE,
}

const FULL_CARD_ART = { x: 0, y: 0, width: STAGE_WIDTH, height: STAGE_HEIGHT }
const COLLECTOR_STRIP = { x: 135, y: 2050, width: 1380, height: 102 }
const NO_PT = { x: 1200, y: 2060, width: 1, height: 1 }

/** Measurements in a common 531×744 reference view of the frame PNGs. */
function frameSeat(left: number, top: number, right: number, bottom: number): SpaceGothicStageRect {
  const frame = SPACE_GOTHIC_FRAME_TRIM_RECT
  return {
    x: frame.x + (left / 531) * frame.width,
    y: frame.y + (top / 744) * frame.height,
    width: ((right - left) / 531) * frame.width,
    height: ((bottom - top) / 744) * frame.height,
  }
}

const WITH_PT = {
  art: FULL_CARD_ART,
  nameBar: frameSeat(65, 65, 466, 96),
  typeLine: frameSeat(56, 418, 475, 445),
  rulesText: frameSeat(76, 466, 454, 605),
  metadataStrip: COLLECTOR_STRIP,
  lowerRight: frameSeat(379, 626, 466, 654),
}

const WITH_SIDES = {
  art: FULL_CARD_ART,
  nameBar: frameSeat(53, 58, 479, 91),
  // The only lower cream plate belongs to rules. Type floats above the center ornament.
  typeLine: frameSeat(71, 542, 460, 578),
  rulesText: frameSeat(51, 644, 480, 672),
  metadataStrip: COLLECTOR_STRIP,
  lowerRight: NO_PT,
}

const NAME_TYPE_RULES = {
  art: FULL_CARD_ART,
  nameBar: frameSeat(52, 46, 479, 77),
  typeLine: frameSeat(51, 457, 480, 484),
  rulesText: frameSeat(54, 499, 477, 646),
  metadataStrip: COLLECTOR_STRIP,
  lowerRight: NO_PT,
}

const NAMEPLATE_FOOTER = {
  art: FULL_CARD_ART,
  nameBar: frameSeat(52, 46, 479, 77),
  typeLine: frameSeat(57, 540, 474, 574),
  rulesText: frameSeat(57, 581, 474, 646),
  metadataStrip: COLLECTOR_STRIP,
  lowerRight: NO_PT,
}

export function getSpaceGothicSetSymbolSize(size: number, typeHeight: number): number {
  return Math.min(size, typeHeight - 6)
}

const VARIANT_RECTS: Record<
  SpaceGothicFrameVariantId,
  {
    art: SpaceGothicStageRect
    nameBar: SpaceGothicStageRect
    typeLine: SpaceGothicStageRect
    rulesText: SpaceGothicStageRect
    metadataStrip: SpaceGothicStageRect
    lowerRight: SpaceGothicStageRect
  }
> = {
  'with-pt': WITH_PT,
  'with-sides': WITH_SIDES,
  'name-type-rules': NAME_TYPE_RULES,
  'nameplate-footer': NAMEPLATE_FOOTER,
}

export function buildSpaceGothicStageRects(variantId: unknown): {
  art: SpaceGothicStageRect
  nameBar: SpaceGothicStageRect
  typeLine: SpaceGothicStageRect
  rulesText: SpaceGothicStageRect
  metadataStrip: SpaceGothicStageRect
  lowerRight: SpaceGothicStageRect
} {
  const opt = getSpaceGothicFrameOption(variantId)
  return VARIANT_RECTS[opt.id]
}

export function spaceGothicVariantHasPtPocket(variantId: unknown): boolean {
  return getSpaceGothicFrameOption(variantId).hasPtPocket
}

/** Full-stage size reference (matte/bleed); PNG itself sits in SPACE_GOTHIC_FRAME_TRIM_RECT. */
export const SPACE_GOTHIC_FRAME_STAGE_SIZE = { width: STAGE_WIDTH, height: STAGE_HEIGHT } as const

/** Clear the hanging trim and center ornament beneath each ornate nameplate. */
export function getSpaceGothicSecondaryNameClearanceY(variant: unknown): number {
  const id = getSpaceGothicFrameOption(variant).id
  const referenceY = id === 'with-sides' ? 144 : id === 'with-pt' ? 128 : 108
  return frameSeat(0, referenceY, 531, 744).y
}
