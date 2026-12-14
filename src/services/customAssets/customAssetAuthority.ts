import type { CustomAssetKind } from './types'
import { isCustomAssetKind } from './types'

/** Stored card / picker value prefix: `customasset:<kind>:<id>`. */
export const CUSTOM_ASSET_VALUE_PREFIX = 'customasset:'

export function encodeCustomAssetValue(kind: CustomAssetKind, id: string): string {
  return `${CUSTOM_ASSET_VALUE_PREFIX}${kind}:${id}`
}

export function parseCustomAssetValue(
  value: string | null | undefined,
): { kind: CustomAssetKind; id: string } | null {
  if (typeof value !== 'string' || !value.startsWith(CUSTOM_ASSET_VALUE_PREFIX)) return null
  const rest = value.slice(CUSTOM_ASSET_VALUE_PREFIX.length)
  const colon = rest.indexOf(':')
  if (colon <= 0) return null
  const kind = rest.slice(0, colon)
  const id = rest.slice(colon + 1)
  if (!isCustomAssetKind(kind) || !id.trim()) return null
  return { kind, id: id.trim() }
}

export function isCustomAssetValue(value: string | null | undefined): boolean {
  return parseCustomAssetValue(value) != null
}

/** Border PNG keys that should behave like texture fills (no OBF overlay). */
export function isCustomBorderAssetValue(value: string | null | undefined): boolean {
  const parsed = parseCustomAssetValue(value)
  return parsed?.kind === 'outer-borders' || parsed?.kind === 'inner-borders'
}
