import { Shape } from 'react-konva'
import type Konva from 'konva'
import type { Context } from 'konva/lib/Context'
import { paintRulesFog, richLines } from '../../../utils/rulesFog'
import type { RichItem } from './textIconsShared'

export function RulesFog({ items, size, ink, opacity }: {
  items: RichItem[]
  size: number
  ink: string
  opacity: number
}) {
  if (!(opacity > 0)) return null
  const lines = richLines(items)
  return <Shape listening={false} sceneFunc={context =>
    paintRulesFog(context._context, lines, size, ink, opacity)} />
}

// Saga reminders and planeswalker rows use Konva's own word wrapping.
export function wrappedRulesInk(ink: string, opacity: number) {
  if (!(opacity > 0)) return { fill: ink }
  return {
    fill: ink,
    sceneFunc(context: Context, shape: Konva.Shape) {
      const label = shape as Konva.Text
      const size = label.fontSize()
      const step = size * label.lineHeight()
      const top = label.verticalAlign() === 'middle' ? (label.height() - label.textArr.length * step) / 2 : 0
      const lines = label.textArr.map(({ width }, i) => ({ x: 0, y: top + i * step, width }))
      paintRulesFog(context._context, lines, size, ink, opacity)
      label._sceneFunc(context)
    },
  }
}
