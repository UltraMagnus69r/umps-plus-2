export const PAIRED_FACE_RENDER_PARAM = '_pipmintFaceRender'

export const isPairedFaceRenderFrame =
  typeof window !== 'undefined' && window.parent !== window &&
  new URLSearchParams(window.location.search).get(PAIRED_FACE_RENDER_PARAM) === '1'

export type PairedCardKind = 'transform' | 'modal' | 'split' | 'aftermath'

export function isPairedCardKind(value: unknown): value is PairedCardKind {
  return value === 'transform' || value === 'modal' || value === 'split' || value === 'aftermath'
}

export function isCombinedSpell(kind: PairedCardKind | undefined): kind is 'split' | 'aftermath' {
  return kind === 'split' || kind === 'aftermath'
}

export const TRANSFORM_STYLES = [
  { id: 'day-night', label: 'Day/Night Transform' },
  { id: 'standard', label: 'Standard Transform' },
  { id: 'mtg', label: 'MTG Transform' },
] as const

export type TransformStyle = (typeof TRANSFORM_STYLES)[number]['id']

export function normalizeTransformStyle(value: unknown): TransformStyle {
  return TRANSFORM_STYLES.find((style) => style.id === value)?.id ?? 'standard'
}

export function isTransformBadgeOnRight(style: TransformStyle, side: 'front' | 'reverse'): boolean {
  return style === 'standard' && side === 'reverse'
}

export function getTransformBadgeSeat(
  row: { x: number; y: number; width: number; height: number },
  right: boolean,
  front = false,
) {
  const size = Math.min(row.height * 1.02, row.width * 0.19)
  const inset = front ? -size * 0.27 : Math.max(4, size * 0.04)
  return {
    x: right ? row.x + row.width - size - inset : row.x + inset,
    y: row.y + (row.height - size) / 2,
    size,
    clearance: inset + size + Math.max(12, size * 0.13),
    collar: size * 0.052,
  }
}
