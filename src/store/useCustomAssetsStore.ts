import { create } from 'zustand'
import {
  encodeCustomAssetValue,
  parseCustomAssetValue,
} from '../services/customAssets/customAssetAuthority'
import {
  addCustomAsset,
  fileToBase64Payload,
  listCustomAssets,
  removeCustomAsset,
} from '../services/customAssets/customAssetsBridge'
import {
  CUSTOM_ASSET_KINDS,
  EMPTY_CUSTOM_ASSETS_MANIFEST,
  type CustomAssetKind,
  type CustomAssetRecord,
  type CustomAssetsManifest,
} from '../services/customAssets/types'

type CustomAssetsState = {
  ready: boolean
  settingsOpen: boolean
  assets: CustomAssetsManifest
  error: string | null
  hydrate: () => Promise<void>
  openSettings: () => void
  closeSettings: () => void
  upload: (kind: CustomAssetKind, file: File) => Promise<CustomAssetRecord | null>
  remove: (kind: CustomAssetKind, id: string) => Promise<void>
  resolveSrc: (value: string | null | undefined) => string | null
  assetsFor: (kind: CustomAssetKind) => CustomAssetRecord[]
}

function findAsset(assets: CustomAssetsManifest, kind: CustomAssetKind, id: string): CustomAssetRecord | null {
  return assets[kind].find((a) => a.id === id) ?? null
}

export const useCustomAssetsStore = create<CustomAssetsState>((set, get) => ({
  ready: false,
  settingsOpen: false,
  assets: { ...EMPTY_CUSTOM_ASSETS_MANIFEST },
  error: null,

  hydrate: async () => {
    try {
      const assets = await listCustomAssets()
      set({ assets, ready: true, error: null })
    } catch (error) {
      set({
        ready: true,
        error: error instanceof Error ? error.message : 'Failed to load custom assets',
        assets: { ...EMPTY_CUSTOM_ASSETS_MANIFEST },
      })
    }
  },

  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),

  upload: async (kind, file) => {
    try {
      const payload = await fileToBase64Payload(file)
      const record = await addCustomAsset({ kind, ...payload })
      set((state) => ({
        assets: {
          ...state.assets,
          [kind]: [record, ...state.assets[kind].filter((a) => a.id !== record.id)],
        },
        error: null,
      }))
      return record
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Upload failed',
      })
      return null
    }
  },

  remove: async (kind, id) => {
    try {
      await removeCustomAsset(kind, id)
      set((state) => ({
        assets: {
          ...state.assets,
          [kind]: state.assets[kind].filter((a) => a.id !== id),
        },
        error: null,
      }))
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Delete failed',
      })
    }
  },

  resolveSrc: (value) => {
    const parsed = parseCustomAssetValue(value)
    if (!parsed) {
      if (typeof value === 'string' && (value.startsWith('data:') || value.startsWith('http') || value.startsWith('umps:'))) {
        return value
      }
      return null
    }
    return findAsset(get().assets, parsed.kind, parsed.id)?.src ?? null
  },

  assetsFor: (kind) => get().assets[kind] ?? [],
}))

export function customAssetPickerValue(kind: CustomAssetKind, id: string): string {
  return encodeCustomAssetValue(kind, id)
}

export function ensureCustomAssetsHydrated(): void {
  const state = useCustomAssetsStore.getState()
  if (!state.ready) void state.hydrate()
}

/** Sync helper for non-React call sites (e.g. outerBorderPngUrl). */
export function resolveCustomAssetSrc(value: string | null | undefined): string | null {
  return useCustomAssetsStore.getState().resolveSrc(value)
}

export { CUSTOM_ASSET_KINDS }
