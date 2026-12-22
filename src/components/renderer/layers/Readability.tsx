import { useMemo } from 'react'
import { Shape } from 'react-konva'
import { useCardStore } from '../../../store/useCardStore'
import { useKonvaPublicImage } from '../../../hooks/useKonvaPublicImage'
import { relativeLuminance } from '../../../utils/rulesPanelColor'
import { paintRulesFog } from '../../../utils/rulesFog'
import { readTreatments, type TextField } from '../../../authority/readability'

type Rect = { x: number; y: number; width: number; height: number }

export function useReadability() {
  const overrides = useCardStore(s => s.cardData.readability)
  const settings = useMemo(() => readTreatments(overrides), [overrides])
  const fog = useCardStore(s => s.cardData.rulesFogOpacity)
  const src = useCardStore(s => s.cardData.artImage)
  const zoom = useCardStore(s => s.cardData.artZoom)
  const dx = useCardStore(s => s.cardData.artOffsetX)
  const dy = useCardStore(s => s.cardData.artOffsetY)
  const needsArt = Object.values(settings).some(v => v === 'auto' || v === 'blend' || v === 'glass')
  const image = useKonvaPublicImage(needsArt ? src : null)
  return useMemo(() => ({
    settings, fog, image, zoom, dx, dy,
  }), [settings, fog, image, zoom, dx, dy])
}

export function treatment(state: ReturnType<typeof useReadability>, field: TextField,
  art: Rect, box: Rect, ink: string, manual: boolean, size: number, exposure = 1) {
  const mode = exposure > 0 ? state.settings[field] : 'none'
  const { image } = state
  const scale = image ? art.width * state.zoom / image.width : 1
  const x = art.x + art.width / 2 + state.dx - (image?.width ?? 0) * scale / 2
  const y = art.y + art.height / 2 + state.dy - (image?.height ?? 0) * scale / 2
  let fill = ink
  if (!manual && image && (mode === 'auto' || mode === 'blend')) {
    const sample = document.createElement('canvas')
    sample.width = sample.height = 12
    const ctx = sample.getContext('2d')
    if (ctx) {
      try {
        ctx.drawImage(image, (box.x-x)/scale, (box.y-y)/scale, box.width/scale, box.height/scale, 0, 0, 12, 12)
        const data = ctx.getImageData(0, 0, 12, 12).data
        let total = 0, count = 0
        for (let i = 0; i < data.length; i += 4) {
          if (!data[i+3]) continue
          total += data[i]*0.213 + data[i+1]*0.715 + data[i+2]*0.072
          count++
        }
        if (count) fill = total / count > 122 ? '#101010' : '#ffffff'
      } catch { /* Preserve selected ink when the browser blocks pixel sampling. */ }
    }
  }
  const light = relativeLuminance(fill.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')) > 0.179
  const contrast = light ? '#000000' : '#ffffff'
  const props = mode === 'shadow' || mode === 'blend'
    ? { fill, shadowColor: contrast, shadowBlur: size * 0.073, shadowOpacity: 0.88, shadowOffsetY: size * 0.032 }
    : mode === 'outline' ? { fill, stroke: contrast, strokeWidth: size * 0.055, fillAfterStrokeEnabled: true }
    : { fill }
  const opacity = mode === 'fog' ? state.fog / 100 * exposure : 0
  const backing = mode === 'gradient' || mode === 'blend' || mode === 'glass' ||
    (mode === 'fog' && field !== 'rules' && field !== 'flavor')
    ? <Shape listening={false} sceneFunc={context => {
      const ctx = context._context
      ctx.save()
      if (mode === 'fog') {
        paintRulesFog(ctx, [{ x: box.x, y: box.y, width: box.width }], box.height, fill, opacity)
      } else {
        const pad = size * 0.6
        const left = box.x - pad, top = box.y - pad
        const width = box.width + 2*pad, height = box.height + 2*pad
        if (mode === 'glass' && image) {
          ctx.beginPath()
          ctx.roundRect(left, top, width, height, size * 0.35)
          ctx.clip()
          ctx.globalAlpha *= exposure * 0.78
          ctx.filter = 'blur(' + Math.max(1, size * 0.095 * Math.abs(ctx.getTransform().a)) + 'px)'
          ctx.drawImage(image, x, y, image.width*scale, image.height*scale)
          ctx.filter = 'none'
          ctx.fillStyle = contrast
          ctx.globalAlpha *= 0.12
          ctx.fillRect(left, top, width, height)
        } else {
          const fade = ctx.createLinearGradient(0, top, 0, top + height)
          const edge = Math.min(0.35, pad * 1.5 / height)
          fade.addColorStop(0, contrast+'00')
          fade.addColorStop(edge, contrast)
          fade.addColorStop(1-edge, contrast)
          fade.addColorStop(1, contrast+'00')
          ctx.fillStyle = fade
          ctx.globalAlpha *= exposure * 0.18
          ctx.fillRect(art.x, top, art.width, height)
        }
      }
      ctx.restore()
    }} /> : null
  return { props, backing, opacity, fill }
}
