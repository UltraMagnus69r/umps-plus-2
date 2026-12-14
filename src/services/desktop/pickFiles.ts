/**
 * Cross-platform file picker.
 *
 * Desktop (Electron): uses dialog.showOpenDialog via IPC — avoids Chromium's
 * XDG FileChooser portal soft-hang on KDE Wayland.
 * Browser / Vite: falls back to a transient <input type="file">.
 */

import { isPipmintDesktop } from '../customAssets/customAssetsBridge'

export type PickFilesOptions = {
  /** HTML accept string, e.g. "image/png,image/jpeg" or ".json,application/json". */
  accept?: string
  multiple?: boolean
  title?: string
}

type ElectronFilter = { name: string; extensions: string[] }

type NativeOpenDialogResult = {
  canceled: boolean
  files: Array<{
    name: string
    mimeType: string
    /** Raw bytes from main (Buffer → Uint8Array over IPC). */
    data: ArrayBuffer | Uint8Array
  }>
}

const EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  json: 'application/json',
}

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg']

/** Map HTML accept tokens to Electron dialog filters. */
export function acceptToElectronFilters(accept?: string): ElectronFilter[] {
  if (!accept || !accept.trim()) {
    return [{ name: 'All Files', extensions: ['*'] }]
  }

  const tokens = accept.split(',').map((t) => t.trim()).filter(Boolean)
  const extensions = new Set<string>()
  let wantsAnyImage = false
  let wantsJson = false

  for (const token of tokens) {
    const lower = token.toLowerCase()
    if (lower === 'image/*') {
      wantsAnyImage = true
      continue
    }
    if (lower === 'application/json' || lower === '.json') {
      wantsJson = true
      extensions.add('json')
      continue
    }
    if (lower.startsWith('.')) {
      extensions.add(lower.slice(1).replace(/[^a-z0-9]/g, ''))
      continue
    }
    if (lower === 'image/svg+xml') {
      extensions.add('svg')
      continue
    }
    if (lower.startsWith('image/')) {
      const sub = lower.slice('image/'.length)
      if (sub === 'jpeg' || sub === 'jpg') {
        extensions.add('jpg')
        extensions.add('jpeg')
      } else {
        extensions.add(sub.replace(/[^a-z0-9]/g, ''))
      }
    }
  }

  if (wantsAnyImage) {
    for (const ext of IMAGE_EXTS) extensions.add(ext)
  }

  const list = [...extensions].filter(Boolean)
  if (list.length === 0) {
    return [{ name: 'All Files', extensions: ['*'] }]
  }

  const name = wantsJson && list.every((e) => e === 'json')
    ? 'JSON'
    : wantsAnyImage || list.every((e) => IMAGE_EXTS.includes(e))
      ? 'Images'
      : 'Files'

  return [{ name, extensions: list }]
}

function bytesToFile(name: string, mimeType: string, data: ArrayBuffer | Uint8Array): File {
  const copy = data instanceof Uint8Array ? data.slice() : new Uint8Array(data)
  const type =
    mimeType && mimeType !== 'application/octet-stream'
      ? mimeType
      : EXT_MIME[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream'
  return new File([copy], name, { type })
}

function pickFilesViaHtmlInput(options: PickFilesOptions): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.hidden = true
    if (options.accept) input.accept = options.accept
    if (options.multiple) input.multiple = true

    let settled = false
    const finish = (files: File[]) => {
      if (settled) return
      settled = true
      input.remove()
      resolve(files)
    }

    input.addEventListener('change', () => {
      finish(input.files ? Array.from(input.files) : [])
    })
    // Cancel: focus returns to window without a change event on most browsers.
    window.addEventListener(
      'focus',
      () => {
        window.setTimeout(() => finish([]), 300)
      },
      { once: true },
    )

    document.body.appendChild(input)
    input.click()
  })
}

/**
 * Open a file picker and return zero or more File objects.
 * Prefer this over raw `<input type="file">` so desktop builds use Electron's dialog.
 */
export async function pickFiles(options: PickFilesOptions = {}): Promise<File[]> {
  if (isPipmintDesktop() && window.pipmintDesktop?.showOpenDialog) {
    const result = (await window.pipmintDesktop.showOpenDialog({
      title: options.title,
      multiple: Boolean(options.multiple),
      filters: acceptToElectronFilters(options.accept),
    })) as NativeOpenDialogResult

    if (result?.canceled || !Array.isArray(result.files) || result.files.length === 0) {
      return []
    }
    return result.files.map((row) => bytesToFile(row.name, row.mimeType, row.data))
  }

  return pickFilesViaHtmlInput(options)
}

/** Convenience: first file or null. */
export async function pickFile(options: Omit<PickFilesOptions, 'multiple'> = {}): Promise<File | null> {
  const files = await pickFiles({ ...options, multiple: false })
  return files[0] ?? null
}

/** Build a FileList for APIs that still expect one (e.g. legacy print helpers). */
export function toFileList(files: File[]): FileList {
  const transfer = new DataTransfer()
  for (const file of files) transfer.items.add(file)
  return transfer.files
}
