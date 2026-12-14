/** Permanent custom asset library kinds (Settings uploads). PKMN layouts are out of scope. */
export const CUSTOM_ASSET_KINDS = [
  'outer-borders',
  'inner-borders',
  'watermarks',
  'expansion-symbols',
] as const

export type CustomAssetKind = (typeof CUSTOM_ASSET_KINDS)[number]

export type CustomAssetRecord = {
  id: string
  kind: CustomAssetKind
  name: string
  /** Display / Konva src (protocol URL on desktop, data URL in browser). */
  src: string
  /** File extension without dot, e.g. png. */
  ext: string
  createdAt: number
}

export type CustomAssetsManifest = Record<CustomAssetKind, CustomAssetRecord[]>

export const EMPTY_CUSTOM_ASSETS_MANIFEST: CustomAssetsManifest = {
  'outer-borders': [],
  'inner-borders': [],
  watermarks: [],
  'expansion-symbols': [],
}

export const CUSTOM_ASSET_KIND_LABELS: Record<CustomAssetKind, string> = {
  'outer-borders': 'Outer borders',
  'inner-borders': 'Inner borders',
  watermarks: 'Watermarks',
  'expansion-symbols': 'Expansion symbols',
}

export function isCustomAssetKind(value: string): value is CustomAssetKind {
  return (CUSTOM_ASSET_KINDS as readonly string[]).includes(value)
}
