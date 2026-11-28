import { PHYS_PPM_600DPI } from '@/domain/geometry/constants'

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

function u32be(n: number): Uint8Array {
  const out = new Uint8Array(4)
  out[0] = (n >>> 24) & 0xff
  out[1] = (n >>> 16) & 0xff
  out[2] = (n >>> 8) & 0xff
  out[3] = n & 0xff
  return out
}

function readU32be(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  )
}

function ascii4(s: string): Uint8Array {
  const out = new Uint8Array(4)
  for (let i = 0; i < 4; i++) out[i] = s.charCodeAt(i) & 0xff
  return out
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1
    }
    t[n] = c >>> 0
  }
  return t
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0)
  const out = new Uint8Array(total)
  let o = 0
  for (const part of parts) {
    out.set(part, o)
    o += part.length
  }
  return out
}

function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_SIGNATURE.length) return false
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false
  }
  return true
}

function buildPhysChunk(xPpm: number, yPpm: number, unit: number): Uint8Array {
  const type = ascii4('pHYs')
  const data = concatBytes([u32be(xPpm), u32be(yPpm), new Uint8Array([unit & 0xff])])
  const length = u32be(data.length)
  const crc = u32be(crc32(concatBytes([type, data])))
  return concatBytes([length, type, data, crc])
}

/** Insert or replace PNG pHYs for print DPI. */
export async function patchPngPhysDpi(
  pngBlob: Blob,
  opts: { xPpm?: number; yPpm?: number; unit?: 0 | 1 } = {},
): Promise<Blob> {
  const xPpm = opts.xPpm ?? PHYS_PPM_600DPI
  const yPpm = opts.yPpm ?? PHYS_PPM_600DPI
  const unit = opts.unit ?? 1

  const src = new Uint8Array(await pngBlob.arrayBuffer())
  if (!isPng(src)) throw new Error('Not a PNG')

  const newPhys = buildPhysChunk(xPpm, yPpm, unit)
  let off = 8
  let ihdrEnd = -1
  let physStart = -1
  let physEnd = -1

  while (off + 8 <= src.length) {
    const len = readU32be(src, off)
    const type = String.fromCharCode(src[off + 4], src[off + 5], src[off + 6], src[off + 7])
    const dataOff = off + 8
    const next = dataOff + len + 4
    if (next > src.length) break
    if (type === 'IHDR') ihdrEnd = next
    if (type === 'pHYs') {
      physStart = off
      physEnd = next
      break
    }
    off = next
  }

  let outBytes: Uint8Array
  if (physStart >= 0 && physEnd > physStart) {
    outBytes = concatBytes([src.slice(0, physStart), newPhys, src.slice(physEnd)])
  } else {
    if (ihdrEnd < 0) throw new Error('Invalid PNG (missing IHDR)')
    outBytes = concatBytes([src.slice(0, ihdrEnd), newPhys, src.slice(ihdrEnd)])
  }

  const copy = new Uint8Array(outBytes.byteLength)
  copy.set(outBytes)
  return new Blob([copy.buffer], { type: 'image/png' })
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/png')
  })
  if (!blob) throw new Error('PNG export failed')
  return blob
}

/**
 * Rotate a canvas 90° counter-clockwise. Output size is (src.height × src.width).
 * Used for Battle MotM: landscape studio render → portrait print/sleeve file.
 */
export function rotateCanvas90Ccw(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = src.height
  out.height = src.width
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('Failed to create canvas context for 90° CCW rotate.')
  ctx.translate(0, out.height)
  ctx.rotate(-Math.PI / 2)
  ctx.drawImage(src, 0, 0)
  return out
}

export async function exportCanvasPng600Dpi(canvas: HTMLCanvasElement): Promise<Blob> {
  const raw = await canvasToPngBlob(canvas)
  return patchPngPhysDpi(raw)
}

/** Browser or Capacitor share-sheet download. Prefer awaiting this on native. */
export async function downloadBlob(blob: Blob, filename: string): Promise<void> {
  const { offerDownload } = await import('../../utils/offerDownload')
  await offerDownload(blob, filename)
}

export function safeFilename(name: string): string {
  const trimmed = name.trim() || 'card'
  return trimmed.replace(/[^\w\-]+/g, '_').slice(0, 80)
}
