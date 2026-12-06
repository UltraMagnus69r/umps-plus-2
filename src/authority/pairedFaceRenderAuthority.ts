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
