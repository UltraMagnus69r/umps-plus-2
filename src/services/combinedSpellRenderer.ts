import { fogForPanel, paintRulesFog, richLines } from '../utils/rulesFog'
import { resolvePreModernRulesTextBoxPublicUrl } from '../data/preModernRulesTextBoxOptions'
import { BLEED_PX, TRIM_HEIGHT, TRIM_WIDTH } from '../authority/geometryAuthority'
import { resolveTypographyFontFace, resolveTypographyInkColor, typographyPtToStagePx } from '../authority/typographyAuthority'
import { fitRichTextItemsInBand, resolveChunks } from '../components/renderer/layers/textIconsShared'
import { CORE_FONT_SPECS, ensureCreativeFontsLoaded } from '../data/fonts'
import { exportCanvasPng600Dpi } from '../domain/export/png'
import type { CardData } from '../store/useCardStore'
import { loadSharedImage } from '../utils/sharedImageLoadCache'

type Half = Omit<CardData, 'pairedFace'>
const FRAME_INK = { W: '#b2aa81', U: '#366080', B: '#56465a', R: '#9b412c', G: '#3f624d' } as const

async function drawHalf(ctx: CanvasRenderingContext2D, half: Half, width: number, height: number) {
  const { name, typeLine, manaCost, cardText, artImage } = half
  const glyphs = resolveChunks(manaCost).filter((chunk) => chunk.kind === 'icon')
  const rules = fitRichTextItemsInBand({
    chunks: resolveChunks(cardText),
    originX: 34,
    originY: height * 0.68,
    maxWidth: width - 68,
    maxHeight: height * 0.28,
    maxFontSize: typographyPtToStagePx(half.rulesTypography.sizePt, 68),
    minFontSize: 20,
    lineHeightRatio: 1.13,
    fontFamily: resolveTypographyFontFace(half.rulesTypography.fontKey, half.rulesTypography.weight).fontStack,
    fontStyle: resolveTypographyFontFace(half.rulesTypography.fontKey, half.rulesTypography.weight).fontStyle,
    measure: (text, font, style, size) => {
      ctx.font = `${style} ${size}px ${font}`
      return ctx.measureText(text).width
    },
  })
  const materialUrl = half.rulesPanelMaterial ? resolvePreModernRulesTextBoxPublicUrl(half.rulesPanelMaterial) : null
  const rulesOpacity = half.rulesPanelTransparent ? half.rulesPanelOpacity / 100 : 1
  const [art, material, icons] = await Promise.all([
    artImage ? loadSharedImage(artImage) : null,
    materialUrl ? loadSharedImage(materialUrl) : null,
    Promise.all([...new Set([
      ...glyphs.map((chunk) => chunk.dataUrl),
      ...rules.items.flatMap((item) => item.kind === 'icon' ? [item.dataUrl] : []),
    ])].map(async (url) => [url, (await loadSharedImage(url))?.img] as const)),
  ])
  const images = new Map(icons)
  const pip = (/\{([WUBRG])/i.exec(manaCost)?.[1]?.toUpperCase() ?? half.colorIdentity[0]) as keyof typeof FRAME_INK | undefined
  ctx.fillStyle = pip ? FRAME_INK[pip] : '#514d4c'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#eee6d9'
  ctx.beginPath()
  ctx.roundRect(17, 17, width - 34, height - 34, 18)
  ctx.save()
  ctx.clip()
  const rulesY = height * 0.66
  ctx.fillRect(0, 0, width, rulesY)
  ctx.globalAlpha *= rulesOpacity
  if (material) {
    ctx.drawImage(material.img, 17, rulesY, width - 34, height - rulesY - 17)
  } else {
    if (half.rulesPanelMaterial === 'none') ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, rulesY, width, height - rulesY)
  }
  ctx.restore()
  ctx.strokeStyle = '#19161a'
  ctx.lineWidth = 4
  ctx.stroke()
  const artY = height * 0.11
  const artH = height * 0.47
  ctx.fillStyle = '#33313a'
  ctx.fillRect(22, artY, width - 44, artH)
  if (art) {
    const ratio = Math.max((width - 44) / art.img.naturalWidth, artH / art.img.naturalHeight) * Math.max(0.1, half.artZoom || 1)
    const w = art.img.naturalWidth * ratio
    const h = art.img.naturalHeight * ratio
    ctx.save()
    ctx.beginPath()
    ctx.rect(22, artY, width - 44, artH)
    ctx.clip()
    ctx.drawImage(art.img, (width - w) / 2 + half.artOffsetX, artY + (artH - h) / 2 + half.artOffsetY, w, h)
    ctx.restore()
  }
  ctx.fillStyle = '#1c1717'
  ctx.textBaseline = 'middle'
  const glyphSize = Math.min(54, height * 0.055)
  const maxNameWidth = width - 76 - glyphs.length * glyphSize
  const nameFace = resolveTypographyFontFace(half.nameTypography.fontKey, half.nameTypography.weight)
  ctx.font = `${nameFace.fontStyle} ${Math.min(typographyPtToStagePx(half.nameTypography.sizePt, 62), height * 0.1)}px ${nameFace.fontStack}`
  ctx.fillStyle = resolveTypographyInkColor(half.nameTypography, '#1c1717')
  ctx.fillText(name, 34, artY * 0.64, Math.max(1, maxNameWidth))
  glyphs.forEach((chunk, i) => {
    const icon = images.get(chunk.dataUrl)
    if (icon) ctx.drawImage(icon, width - 34 - (glyphs.length - i) * glyphSize, artY * 0.64 - glyphSize / 2, glyphSize, glyphSize)
  })
  ctx.beginPath()
  ctx.moveTo(22, height * 0.658)
  ctx.lineTo(width - 22, height * 0.658)
  ctx.stroke()
  const typeFace = resolveTypographyFontFace(half.typeTypography.fontKey, half.typeTypography.weight)
  ctx.fillStyle = resolveTypographyInkColor(half.typeTypography, '#1c1717')
  ctx.font = `${typeFace.fontStyle} ${Math.min(typographyPtToStagePx(half.typeTypography.sizePt, 44), height * 0.063)}px ${typeFace.fontStack}`
  ctx.fillText(typeLine, 34, height * 0.625, width - 68)
  ctx.textBaseline = 'top'
  const rulesFace = resolveTypographyFontFace(half.rulesTypography.fontKey, half.rulesTypography.weight)
  ctx.fillStyle = resolveTypographyInkColor(half.rulesTypography, rulesOpacity < 0.5 ? '#fff9ec' : '#1c1717')
  ctx.font = `${rulesFace.fontStyle} ${rules.fontSize}px ${rulesFace.fontStack}`
  if (rulesOpacity < 1 && half.readability?.rules === 'fog') paintRulesFog(ctx, richLines(rules.items), rules.fontSize, ctx.fillStyle, fogForPanel(rulesOpacity, half.rulesFogOpacity))
  for (const item of rules.items) {
    if (item.kind === 'text') ctx.fillText(item.text, item.x, item.y)
    else {
      const icon = images.get(item.dataUrl)
      if (icon) ctx.drawImage(icon, item.x, item.y, item.size, item.size)
    }
  }
}

export async function renderCombinedSpell(front: Half, second: Half, kind: 'split' | 'aftermath', includeBleed: boolean) {
  await Promise.all([
    Promise.allSettled(CORE_FONT_SPECS.map((spec) => document.fonts.load(spec))),
    ensureCreativeFontsLoaded([front, second].flatMap((half) => [
      half.nameTypography.fontKey, half.typeTypography.fontKey, half.rulesTypography.fontKey,
    ])),
  ])
  const bleed = includeBleed ? BLEED_PX : 0
  const canvas = document.createElement('canvas')
  canvas.width = TRIM_WIDTH + 2 * bleed
  canvas.height = TRIM_HEIGHT + 2 * bleed
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('The split preview could not be rendered.')
  ctx.fillStyle = '#0b090a'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const border = 50
  const width = TRIM_WIDTH - 2 * border
  const height = (TRIM_HEIGHT - 2 * border - 65) / 2
  ctx.translate(bleed + border, bleed + border)
  const drawRotated = async (half: Half, top: number, clockwise = false) => {
    ctx.save()
    ctx.translate(clockwise ? width : 0, clockwise ? top : top + height)
    ctx.rotate((clockwise ? 1 : -1) * Math.PI / 2)
    await drawHalf(ctx, half, height, width)
    ctx.restore()
  }
  if (kind === 'aftermath') {
    ctx.save()
    await drawHalf(ctx, front, width, height)
    ctx.restore()
    await drawRotated(second, height + 5, true)
  } else {
    await drawRotated(second, 0)
    await drawRotated(front, height + 5)
  }
  ctx.fillStyle = '#fff9ec'
  ctx.font = '26px Georgia, serif'
  ctx.fillText([front.set?.toUpperCase(), front.collector_number, front.artist].filter(Boolean).join(' • '), 0, 2 * height + 34)
  return exportCanvasPng600Dpi(canvas)
}
