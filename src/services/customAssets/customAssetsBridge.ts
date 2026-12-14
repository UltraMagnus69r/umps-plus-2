import {
  CUSTOM_ASSET_KINDS,
  EMPTY_CUSTOM_ASSETS_MANIFEST,
  isCustomAssetKind,
  type CustomAssetKind,
  type CustomAssetRecord,
  type CustomAssetsManifest,
} from './types'

const WEB_DB_NAME = 'pipmint-custom-assets'
const WEB_DB_VERSION = 1
const WEB_STORE = 'assets'

type DesktopOpenDialogFilter = { name: string; extensions: string[] }

type DesktopOpenDialogResult = {
  canceled: boolean
  files: Array<{
    name: string
    mimeType: string
    data: ArrayBuffer | Uint8Array
  }>
}

type DesktopApi = {
  isDesktop: true
  onOpenSettings: (handler: () => void) => () => void
  listCustomAssets: () => Promise<CustomAssetsManifest>
  addCustomAsset: (payload: {
    kind: CustomAssetKind
    name: string
    ext: string
    dataBase64: string
  }) => Promise<CustomAssetRecord>
  removeCustomAsset: (payload: { kind: CustomAssetKind; id: string }) => Promise<boolean>
  getUserDataPath: () => Promise<string>
  /** Electron dialog.showOpenDialog — avoids HTML file inputs on Wayland/KDE. */
  showOpenDialog: (options: {
    title?: string
    multiple?: boolean
    filters?: DesktopOpenDialogFilter[]
  }) => Promise<DesktopOpenDialogResult>
}

declare global {
  interface Window {
    pipmintDesktop?: DesktopApi
  }
}

export function isPipmintDesktop(): boolean {
  return typeof window !== 'undefined' && window.pipmintDesktop?.isDesktop === true
}

function openWebDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(WEB_DB_NAME, WEB_DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(WEB_STORE)) {
        db.createObjectStore(WEB_STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
  })
}

async function listWebAssets(): Promise<CustomAssetsManifest> {
  const out: CustomAssetsManifest = {
    'outer-borders': [],
    'inner-borders': [],
    watermarks: [],
    'expansion-symbols': [],
  }
  try {
    const db = await openWebDb()
    const rows = await new Promise<CustomAssetRecord[]>((resolve, reject) => {
      const tx = db.transaction(WEB_STORE, 'readonly')
      const store = tx.objectStore(WEB_STORE)
      const req = store.getAll()
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'))
      req.onsuccess = () => resolve((req.result as CustomAssetRecord[]) ?? [])
    })
    db.close()
    for (const row of rows) {
      if (!isCustomAssetKind(row.kind)) continue
      out[row.kind].push(row)
    }
    for (const kind of CUSTOM_ASSET_KINDS) {
      out[kind].sort((a, b) => b.createdAt - a.createdAt)
    }
  } catch {
    return { ...EMPTY_CUSTOM_ASSETS_MANIFEST }
  }
  return out
}

async function addWebAsset(input: {
  kind: CustomAssetKind
  name: string
  ext: string
  dataBase64: string
}): Promise<CustomAssetRecord> {
  const id = crypto.randomUUID()
  const mime =
    input.ext === 'jpg' || input.ext === 'jpeg'
      ? 'image/jpeg'
      : input.ext === 'webp'
        ? 'image/webp'
        : input.ext === 'gif'
          ? 'image/gif'
          : input.ext === 'svg'
            ? 'image/svg+xml'
            : 'image/png'
  const record: CustomAssetRecord = {
    id,
    kind: input.kind,
    name: input.name,
    ext: input.ext,
    src: `data:${mime};base64,${input.dataBase64}`,
    createdAt: Date.now(),
  }
  const db = await openWebDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(WEB_STORE, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'))
    tx.objectStore(WEB_STORE).put(record)
  })
  db.close()
  return record
}

async function removeWebAsset(kind: CustomAssetKind, id: string): Promise<boolean> {
  const db = await openWebDb()
  const existing = await new Promise<CustomAssetRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(WEB_STORE, 'readonly')
    const req = tx.objectStore(WEB_STORE).get(id)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB get failed'))
    req.onsuccess = () => resolve(req.result as CustomAssetRecord | undefined)
  })
  if (!existing || existing.kind !== kind) {
    db.close()
    return false
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(WEB_STORE, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'))
    tx.objectStore(WEB_STORE).delete(id)
  })
  db.close()
  return true
}

export async function listCustomAssets(): Promise<CustomAssetsManifest> {
  if (isPipmintDesktop() && window.pipmintDesktop) {
    return window.pipmintDesktop.listCustomAssets()
  }
  return listWebAssets()
}

export async function addCustomAsset(input: {
  kind: CustomAssetKind
  name: string
  ext: string
  dataBase64: string
}): Promise<CustomAssetRecord> {
  if (isPipmintDesktop() && window.pipmintDesktop) {
    return window.pipmintDesktop.addCustomAsset(input)
  }
  return addWebAsset(input)
}

export async function removeCustomAsset(kind: CustomAssetKind, id: string): Promise<boolean> {
  if (isPipmintDesktop() && window.pipmintDesktop) {
    return window.pipmintDesktop.removeCustomAsset({ kind, id })
  }
  return removeWebAsset(kind, id)
}

export function subscribeOpenSettings(handler: () => void): () => void {
  if (isPipmintDesktop() && window.pipmintDesktop) {
    return window.pipmintDesktop.onOpenSettings(handler)
  }
  const onEvent = () => handler()
  window.addEventListener('umps-open-settings', onEvent)
  return () => window.removeEventListener('umps-open-settings', onEvent)
}

export async function fileToBase64Payload(file: File): Promise<{
  name: string
  ext: string
  dataBase64: string
}> {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  const dataBase64 = btoa(binary)
  const rawExt = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ext = rawExt || 'png'
  const name = file.name.replace(/\.[^.]+$/, '').trim() || 'Custom asset'
  return { name, ext, dataBase64 }
}
