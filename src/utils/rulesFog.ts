import type { RichItem } from '../components/renderer/layers/textIconsShared'
import { relativeLuminance } from './rulesPanelColor'

export const DEFAULT_RULES_FOG = 20

export function fogForPanel(panelOpacity: number, fogPercent = DEFAULT_RULES_FOG) {
  return (1 - panelOpacity) * fogPercent / 100
}

type Line = { x: number; y: number; width: number }

// The rich text renderer positions individual words. Keep one continuous
// backing per baseline, including the gaps occupied by inline mana symbols.
export function richLines(items: RichItem[]): Line[] {
  const lines = new Map<number, Line>()
  for (const item of items) {
    if (item.kind !== 'text' || !item.text.trim()) continue
    const line = lines.get(item.y)
    if (!line) lines.set(item.y, { x: item.x, y: item.y, width: item.width })
    else {
      const end = Math.max(line.x + line.width, item.x + item.width)
      line.x = Math.min(line.x, item.x)
      line.width = end - line.x
    }
  }
  return [...lines.values()]
}

export function paintRulesFog(ctx: CanvasRenderingContext2D, lines: Line[], size: number, ink: string, opacity: number) {
  if (!lines.length || !(opacity > 0)) return
  const hex = ink.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
  ctx.save()
  ctx.fillStyle = relativeLuminance(hex) > 0.179 ? '#000' : '#fff'
  // Fill all rows in one path per pass so overlapping edges never double the opacity.
  const steps = 12
  const alpha = ctx.globalAlpha
  let previous = 0
  for (let i = steps; i > 0; i--) {
    const t = (i - 1) / (steps - 1)
    const target = opacity * (1 - t * t * (3 - 2 * t))
    ctx.globalAlpha = alpha * (target - previous) / (1 - previous)
    previous = target
    ctx.beginPath()
    for (const line of lines) {
      const dx = size * (0.12 + 0.55 * t)
      const dy = size * (0.02 + 0.33 * t)
      ctx.roundRect(line.x - dx, line.y - dy, line.width + dx * 2, size + dy * 2, size * 0.22)
    }
    ctx.fill()
  }
  ctx.restore()
}
