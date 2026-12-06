import { memo, useEffect, useMemo, useState } from 'react'
import { Image, Layer, Shape } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  CROWN_ASSET_OPAQUE,
  CROWN_ASSET_SLOT,
  resolveCrownNamePlateOuter,
  shouldRenderNameplateCrown,
} from '../../../authority/crownLayoutAuthority'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import type { NameplateBoxShape } from '../../../authority/nameplateShapeAuthority'
import {
  normalizeHexColor,
  resolveCrownPublicUrl,
  resolveCrownShadowPublicUrl,
} from '../../../data/crownOptions'
import { createBoxPanelInnerFillStyle } from '../../../authority/boxPanelFillAuthority'
import { createPanelTexturePattern, effectivePanelBackground, isUploadedCrownTexture } from '../../../authority/panelBackgroundAuthority'
import { usePanelBackgroundImage } from '../../../hooks/usePanelBackgroundImage'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v = parseInt(m[1], 16)
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 }
}

/**
 * Multiply-tint a near-white crown fill toward `tintHex`.
 * Gold-base assets made multiply a no-op vs default `#efc263` — white luminance fixes that.
 */
function tintCrownFill(source: HTMLImageElement, tintHex: string): HTMLCanvasElement {
  const w = Math.max(1, source.naturalWidth || source.width)
  const h = Math.max(1, source.naturalHeight || source.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas
  ctx.drawImage(source, 0, 0, w, h)
  const rgb = parseHexRgb(tintHex)
  if (!rgb) return canvas
  const imageData = ctx.getImageData(0, 0, w, h)
  const { data } = imageData
  const { r: tr, g: tg, b: tb } = rgb
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (!a) continue
    data[i] = (data[i] * tr) / 255
    data[i + 1] = (data[i + 1] * tg) / 255
    data[i + 2] = (data[i + 2] * tb) / 255
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

type CrownShadowPass = 'drop' | 'stroke'

/**
 * Recolor shadow overlay into a single pass:
 * - `drop`: dark body + outer ring → shadow color (drawn under fill)
 * - `stroke`: bright edge highlight only (drawn above fill, low opacity)
 */
function tintCrownShadowOverlay(
  source: HTMLImageElement,
  shadowHex: string,
  pass: CrownShadowPass,
): HTMLCanvasElement {
  const w = Math.max(1, source.naturalWidth || source.width)
  const h = Math.max(1, source.naturalHeight || source.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas
  ctx.drawImage(source, 0, 0, w, h)
  const rgb = parseHexRgb(shadowHex)
  if (!rgb) return canvas
  const imageData = ctx.getImageData(0, 0, w, h)
  const { data } = imageData
  const { r: sr, g: sg, b: sb } = rgb
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (!a) continue
    const lum = (data[i] + data[i + 1] + data[i + 2]) / 3
    const isStroke = lum >= 160
    if (pass === 'stroke') {
      if (!isStroke) {
        data[i + 3] = 0
        continue
      }
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = Math.min(220, Math.max(a, 120))
      continue
    }
    // drop pass — keep dark body / outer ring only
    if (isStroke) {
      data[i + 3] = 0
      continue
    }
    data[i] = sr
    data[i + 1] = sg
    data[i + 2] = sb
    data[i + 3] = Math.min(255, Math.max(a, Math.round(a * 1.25 + 28)))
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`failed to load ${url}`))
    img.src = url
  })
}

/**
 * Showcase-style nameplate crown — above art / inner border / FrameLayer art bevel,
 * below NamePlateLayer.
 * Modern layout variant only (gated with crownAssetId).
 */
function CrownLayer() {
  const crownProfile = useCardStore((s) => s.creatorStylePreview.crownProfile ?? s.cardData.crownProfile)
  const {
    typeLine,
    manaCost,
    crownAssetId,
    crownColor,
    crownShadowEnabled,
    crownShadowColor,
    currentLayout,
    activeLayout,
    bezierPlateEnabled,
    nameBarShape,
    background,
    frostEnabled,
    frostOpacity,
    strokeColor,
  } = useCardStore(
    (s) => ({
      typeLine: s.cardData.typeLine,
      manaCost: s.cardData.manaCost,
      crownAssetId: (s.creatorStylePreview.crownAssetId ?? s.cardData.crownAssetId),
      crownColor: (s.creatorStylePreview.crownColor ?? s.cardData.crownColor),
      crownShadowEnabled: s.cardData.crownShadowEnabled,
      crownShadowColor: (s.creatorStylePreview.crownShadowColor ?? s.cardData.crownShadowColor),
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      bezierPlateEnabled: s.cardData.bezierPlateEnabled,
      nameBarShape: s.cardData.nameBarShape as NameplateBoxShape,
      background: effectivePanelBackground('crownBackground', s.cardData.crownBackground, s.panelBackgroundPreview),
      frostEnabled: s.cardData.panelFrostEnabled,
      frostOpacity: s.cardData.panelFrostOpacity,
      strokeColor: resolveProceduralIdentity(
        s.cardData.typeLine, s.cardData.colorIdentity, s.cardData.name,
        s.cardData.manaCost, s.autoColorEnabled, s.manualColorKey, s.manualColorHex1,
        s.manualColorHex2, s.manualColorHex3, s.manualColorHex4, s.manualColorHex5, s.manualColorCount,
      ).stroke,
    }),
    shallow,
  )

  const enabled = shouldRenderNameplateCrown({
    layout: activeLayout,
    currentLayout,
    crownAssetId,
  })
  const assetUrl = enabled ? resolveCrownPublicUrl(crownAssetId) : null
  const shadowUrl =
    enabled && crownShadowEnabled ? resolveCrownShadowPublicUrl(crownAssetId) : null

  const tintHex = normalizeHexColor(crownColor, '#efc263')
  const shadowHex = normalizeHexColor(crownShadowColor, '#14100c')

  const [fillSrc, setFillSrc] = useState<HTMLImageElement | null>(null)
  const [shadowSrc, setShadowSrc] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!assetUrl) {
      setFillSrc(null)
      return
    }
    let cancelled = false
    loadImage(assetUrl)
      .then((img) => {
        if (!cancelled) setFillSrc(img)
      })
      .catch(() => {
        if (!cancelled) setFillSrc(null)
      })
    return () => {
      cancelled = true
    }
  }, [assetUrl])

  useEffect(() => {
    if (!shadowUrl) {
      setShadowSrc(null)
      return
    }
    let cancelled = false
    loadImage(shadowUrl)
      .then((img) => {
        if (!cancelled) setShadowSrc(img)
      })
      .catch(() => {
        if (!cancelled) setShadowSrc(null)
      })
    return () => {
      cancelled = true
    }
  }, [shadowUrl])

  const tintedFill = useMemo(() => {
    if (!fillSrc) return null
    return tintCrownFill(fillSrc, tintHex)
  }, [fillSrc, tintHex])

  const tintedShadowDrop = useMemo(() => {
    if (!shadowSrc || !crownShadowEnabled) return null
    return tintCrownShadowOverlay(shadowSrc, shadowHex, 'drop')
  }, [shadowSrc, crownShadowEnabled, shadowHex])

  const tintedShadowStroke = useMemo(() => {
    if (!shadowSrc || !crownShadowEnabled) return null
    return tintCrownShadowOverlay(shadowSrc, shadowHex, 'stroke')
  }, [shadowSrc, crownShadowEnabled, shadowHex])

  const plate = useMemo(
    () =>
      enabled
        ? resolveCrownNamePlateOuter({
            layout: activeLayout,
            currentLayout,
            bezierPlateEnabled: !!bezierPlateEnabled,
            nameBarShape,
          })
        : null,
    [enabled, activeLayout, currentLayout, bezierPlateEnabled, nameBarShape],
  )

  const texture = usePanelBackgroundImage(background)
  if (!plate || (crownAssetId === 'auto-legendary' && !/^legendary\b/i.test(typeLine.trim()))) return null

  const inkByMana: Record<string, string> = { W: '#b8ab8a', U: '#54718a', B: '#746c77', R: '#9d594f', G: '#637b5d' }
  const pip = /\{([WUBRG])\}/i.exec(manaCost)?.[1]?.toUpperCase() ?? ''
  const fill = crownAssetId === 'auto-legendary' && tintHex === '#efc263'
    ? inkByMana[pip] ?? '#777079' : tintHex
  const strokeRgb = parseHexRgb(strokeColor)
  const line = strokeRgb
    ? `rgb(${Math.round(strokeRgb.r * 0.60)},${Math.round(strokeRgb.g * 0.60)},${Math.round(strokeRgb.b * 0.60)})`
    : strokeColor
  const overhang = plate.w * 0.027
  const rise = plate.h * (crownProfile === 'arch' ? 0.29 : 0.36)
  const outer = {
    x: plate.x - overhang,
    y: plate.y - rise,
    w: plate.w + overhang * 2,
    h: plate.h + rise + plate.h * 0.10,
  }
  const showAsset = Boolean(tintedFill && !background)
  const crop = {
    x: CROWN_ASSET_OPAQUE.x,
    y: CROWN_ASSET_OPAQUE.y,
    width: CROWN_ASSET_OPAQUE.w,
    height: CROWN_ASSET_SLOT.y - CROWN_ASSET_OPAQUE.y + 13,
  }
  const draw = {
    x: plate.x + plate.w * 0.018,
    y: plate.y - rise * 0.88,
    w: plate.w * 0.964,
    h: rise * 0.94,
  }

  // Soft drop offset in stage px — keeps shadow readable under/around the fill.
  const dropY = crownShadowEnabled ? Math.max(3, Math.round(draw.h * 0.014)) : 0
  const dropX = crownShadowEnabled ? Math.max(1, Math.round(draw.w * 0.0025)) : 0

  return (
    <Layer listening={false}>
      <Shape x={outer.x} y={outer.y} listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          const top = crownProfile === 'arch'
            ? 'M 1 22 Q 7 8 18 12 Q 50 -3 82 12 Q 93 8 99 22'
            : crownProfile === 'scalloped'
              ? 'M 1 22 Q 5 4 11 13 Q 17 20 25 7 Q 35 17 43 9 Q 50 -4 57 9 Q 65 17 75 7 Q 83 20 89 13 Q 95 4 99 22'
              : 'M 1 22 L 4 10 Q 12 17 17 8 Q 24 15 42 9 Q 50 -2 58 9 Q 76 15 83 8 Q 88 17 96 10 L 99 22'
          const design = new Path2D(top + ' L 98 39 L 100 53 L 98 65 L 98 91 L 95 99 H 5 L 2 91 L 2 65 L 0 53 L 2 39 Z')
          const outline = new Path2D()
          outline.addPath(design, new DOMMatrix().scale(outer.w / 100, outer.h / 100))
          c.fillStyle = texture && isUploadedCrownTexture(background)
            ? createPanelTexturePattern(c, outer.w, outer.h, texture, frostEnabled ? frostOpacity : 0)
            : createBoxPanelInnerFillStyle(c, outer.w, outer.h, background || fill,
                false, 'vertical', 100, false, texture, Boolean(background && frostEnabled), frostOpacity)
          c.fill(outline)
          c.strokeStyle = line
          c.lineWidth = 6
          c.lineJoin = 'round'
          c.stroke(outline)
          if (crownShadowEnabled && !showAsset) {
            c.save()
            c.globalAlpha = 0.24
            c.strokeStyle = shadowHex
            c.lineWidth = 10
            c.stroke(outline)
            c.restore()
          }
        }}
      />
      {showAsset && tintedShadowDrop ? (
        <Image
          key={`crown-drop-${crownAssetId}-${shadowHex}`}
          image={tintedShadowDrop}
          crop={crop}
          x={draw.x + dropX}
          y={draw.y + dropY}
          width={draw.w}
          height={draw.h}
          listening={false}
          imageSmoothingEnabled={true}
          opacity={0.95}
        />
      ) : null}
      {showAsset && tintedFill && <Image
        key={`crown-fill-${crownAssetId}-${tintHex}`}
        image={tintedFill}
        crop={crop}
        x={draw.x}
        y={draw.y}
        width={draw.w}
        height={draw.h}
        listening={false}
        imageSmoothingEnabled={true}
        opacity={0.42}
      />}
      {showAsset && tintedShadowStroke ? (
        <Image
          key={`crown-stroke-${crownAssetId}-${shadowHex}`}
          image={tintedShadowStroke}
          crop={crop}
          x={draw.x}
          y={draw.y}
          width={draw.w}
          height={draw.h}
          listening={false}
          imageSmoothingEnabled={true}
          opacity={0.35}
        />
      ) : null}
    </Layer>
  )
}

export default memo(CrownLayer)
