/**
 * Module 5.2 — Local watermark assets (Typal guild set). Paths are served from `public/watermarks/`.
 * Permanent Settings uploads use `customasset:watermarks:<id>` values (see customAssetAuthority).
 */
import { isCustomAssetValue, parseCustomAssetValue } from '../services/customAssets/customAssetAuthority'
import { resolveCustomAssetSrc } from '../store/useCustomAssetsStore'

export const WATERMARK_PATH_KEYS = [
  'none',
  'custom',
  'azorius',
  'boros',
  'dimir',
  'golgari',
  'gruul',
  'izzet',
  'orzhov',
  'rakdos',
  'selesnya',
  'simic',
] as const

export type WatermarkBuiltinKey = (typeof WATERMARK_PATH_KEYS)[number]
/** Built-in key, legacy one-shot upload (`custom`), or permanent `customasset:watermarks:<id>`. */
export type WatermarkPathKey = WatermarkBuiltinKey | (string & {})

export const WATERMARK_SELECT_OPTIONS: { value: WatermarkBuiltinKey; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'custom', label: 'Custom (one-shot upload)' },
  { value: 'azorius', label: 'Azorius' },
  { value: 'boros', label: 'Boros' },
  { value: 'dimir', label: 'Dimir' },
  { value: 'golgari', label: 'Golgari' },
  { value: 'gruul', label: 'Gruul' },
  { value: 'izzet', label: 'Izzet' },
  { value: 'orzhov', label: 'Orzhov' },
  { value: 'rakdos', label: 'Rakdos' },
  { value: 'selesnya', label: 'Selesnya' },
  { value: 'simic', label: 'Simic' },
]

/** Public URL for Konva Image `src` (Vite `public/` or permanent custom library). */
export function getWatermarkAssetUrl(key: WatermarkPathKey): string | null {
  if (key === 'none') return null
  if (key === 'custom') return null
  if (isCustomAssetValue(key)) {
    const parsed = parseCustomAssetValue(key)
    if (parsed?.kind !== 'watermarks') return null
    return resolveCustomAssetSrc(key)
  }
  return `/watermarks/${key}.png`
}

const SCRYWATERMARK_ALIASES: Record<string, WatermarkPathKey> = {
  azorius: 'azorius',
  boros: 'boros',
  dimir: 'dimir',
  golgari: 'golgari',
  gruul: 'gruul',
  izzet: 'izzet',
  orzhov: 'orzhov',
  rakdos: 'rakdos',
  selesnya: 'selesnya',
  simic: 'simic',
  colorpie: 'none',
  miracle: 'none',
  draft: 'none',
  converted: 'none',
}

/**
 * Map Scryfall `card.watermark` string to a local watermark key, or null if unknown / none.
 */
export function mapScryfallWatermarkToPath(raw: string | null | undefined): WatermarkPathKey | null {
  if (raw == null || typeof raw !== 'string') return null
  const k = raw.trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (!k) return null
  return SCRYWATERMARK_ALIASES[k] ?? null
}

export function isWatermarkPathKey(v: string): v is WatermarkPathKey {
  if ((WATERMARK_PATH_KEYS as readonly string[]).includes(v)) return true
  const parsed = parseCustomAssetValue(v)
  return parsed?.kind === 'watermarks'
}
