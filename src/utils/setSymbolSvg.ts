import { getSetSymbolUrl } from '../services/scryfallService'
import { getSetSymbolRarityFill, normalizeRarity, SET_SYMBOL_RARITY_FILLS } from '../../rarityAuthority'

/**
 * Module 5.2 — tint fetched Scryfall set SVG for Konva `Image` (data URL / blob URL).
 */

const SKIP_TAGS = new Set(['defs', 'style', 'title', 'desc', 'clippath', 'mask', 'metadata', 'lineargradient', 'radialgradient', 'stop'])

function applyFill(el: Element, fillHex: string) {
  const n = el.tagName.toLowerCase()
  if (SKIP_TAGS.has(n)) return
  if (n === 'g') {
    for (const c of Array.from(el.children)) applyFill(c, fillHex)
    return
  }
  if (
    ['path', 'circle', 'rect', 'polygon', 'polyline', 'ellipse', 'line', 'text', 'use'].includes(
      n,
    )
  ) {
    const f = el.getAttribute('fill')
    if (f === 'none' || f === 'transparent') return
    el.setAttribute('fill', fillHex)
  }
}

export function tintSvgXmlForSetSymbol(svgXml: string, fillHex: string): string {
  try {
    const doc = new DOMParser().parseFromString(svgXml, 'image/svg+xml')
    if (doc.querySelector('parsererror')) return svgXml
    const svg = doc.documentElement
    if (!svg || svg.tagName.toLowerCase() !== 'svg') return svgXml
    applyFill(svg, fillHex)
    return new XMLSerializer().serializeToString(svg)
  } catch {
    return svgXml
  }
}

export function setSymbolFillFromRarity(rarity: string | undefined): string {
  const r = normalizeRarity(rarity)
  if (r === 'common' || r === 'uncommon' || r === 'rare' || r === 'mythic') {
    return getSetSymbolRarityFill(r)
  }
  return SET_SYMBOL_RARITY_FILLS.common
}

function buildSolidSilhouette(source: CanvasImageSource, w: number, h: number, fill: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0, w, h)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  return c
}

function drawDilatedMask(
  ctx: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue
      ctx.drawImage(mask, x + dx, y + dy)
    }
  }
}

async function withScryfallSetSymbolOutline(img: HTMLImageElement, fillHex: string): Promise<HTMLImageElement> {
  const w = Math.max(1, img.naturalWidth || img.width || 1)
  const h = Math.max(1, img.naturalHeight || img.height || 1)
  const whiteStrokePx = 6
  const blackStrokePx = 8 // 6px white + 2px outer black
  const pad = blackStrokePx + 1

  const tintedBase = buildSolidSilhouette(img, w, h, fillHex)

  const canvas = document.createElement('canvas')
  canvas.width = w + pad * 2
  canvas.height = h + pad * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return img

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const whiteMask = buildSolidSilhouette(tintedBase, w, h, '#ffffff')
  const blackMask = buildSolidSilhouette(tintedBase, w, h, '#000000')
  const originX = pad
  const originY = pad

  // Draw outside-in so white remains visible between symbol and black ring.
  drawDilatedMask(ctx, blackMask, originX, originY, blackStrokePx)
  drawDilatedMask(ctx, whiteMask, originX, originY, whiteStrokePx)
  ctx.drawImage(tintedBase, originX, originY, w, h)

  const outlined = new window.Image()
  outlined.crossOrigin = 'anonymous'
  await new Promise<void>((resolve, reject) => {
    outlined.onload = () => resolve()
    outlined.onerror = () => reject(new Error('outlined set symbol decode failed'))
    outlined.src = canvas.toDataURL('image/png')
  })
  return outlined
}

// These promo sheets use their base expansion marks.
const PROMO_PARENT: Record<string, string> = { psos: 'sos', pfin: 'fin', peoe: 'eoe' }
const expansionSymbolCache = new Map<string, Promise<HTMLImageElement | null>>()

export function loadExpansionSymbol(setCode: string, fill: string): Promise<HTMLImageElement | null> {
  const code = setCode.trim().toLowerCase()
  if (!code) return Promise.resolve(null)
  const key = `${code}:${fill}`
  const cached = expansionSymbolCache.get(key)
  if (cached) return cached

  const pending = (async () => {
    const candidates = new Set([PROMO_PARENT[code] ?? code, code])
    for (const candidate of candidates) {
      try {
        const res = await fetch(getSetSymbolUrl(candidate), { signal: AbortSignal.timeout(5000) })
        if (!res.ok) continue
        const xml = await res.text()
        if (!xml.includes('<svg')) continue
        const tinted = tintSvgXmlForSetSymbol(xml, fill)
        const objectUrl = URL.createObjectURL(new Blob([tinted], { type: 'image/svg+xml;charset=utf-8' }))
        try {
          const image = new window.Image()
          image.src = objectUrl
          await image.decode()
          return await withScryfallSetSymbolOutline(image, fill)
        } finally {
          URL.revokeObjectURL(objectUrl)
        }
      } catch {
        // Try the next candidate when a CDN entry is missing or malformed.
      }
    }
    return null
  })()
  if (expansionSymbolCache.size >= 64) {
    const oldest = expansionSymbolCache.keys().next().value
    if (oldest) expansionSymbolCache.delete(oldest)
  }
  expansionSymbolCache.set(key, pending)
  void pending.then((image) => {
    if (!image && expansionSymbolCache.get(key) === pending) expansionSymbolCache.delete(key)
  })
  return pending
}
