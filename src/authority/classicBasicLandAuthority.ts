import type { LayoutId } from './layoutTaxonomy'

const basics = {
  plains: '#eae4ce',
  island: '#bad4e4',
  swamp: '#c6bec8',
  mountain: '#e8b5a4',
  forest: '#bccfc0',
}

export function supportsClassicBasicLand(layout: LayoutId): boolean {
  return layout.family === 'land' && (layout.variant === 'modern' || layout.variant === 'pre-modern')
}

export function resolveClassicBasicLand(layout: LayoutId, enabled: boolean, typeLine: string) {
  if (!enabled || !supportsClassicBasicLand(layout)) return null
  const [type, subtypes = ''] = typeLine.toLowerCase().split(/[—–-]/, 2)
  if (!/\bbasic\b/.test(type) || !/\bland\b/.test(type)) return null
  const basic = (Object.keys(basics) as (keyof typeof basics)[])
    .find((key) => subtypes.trim().split(/\s+/).includes(key))
  return basic ? { basic, color: basics[basic] } : null
}
