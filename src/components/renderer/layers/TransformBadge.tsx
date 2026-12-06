import { Circle, Group, Line, Path } from 'react-konva'
import type { TransformStyle } from '../../../authority/pairedFaceRenderAuthority'

export default function TransformBadge({ x, y, size, style, reverse }: {
  x: number; y: number; size: number; style: TransformStyle; reverse: boolean
}) {
  const ink = reverse ? '#ffffff' : '#191919'
  const base = reverse ? '#191919' : '#eeeeee'
  return (
    <Group x={x} y={y} scaleX={size / 40} scaleY={size / 40} listening={false}>
      <Circle x={20} y={20} radius={19} fill={base} stroke={ink} strokeWidth={2} />
      <Circle x={20} y={20} radius={16} stroke={reverse ? '#aaaaaa' : '#636363'} strokeWidth={1} />
      {style === 'standard' && (
        <Line points={reverse ? [11, 14, 29, 14, 20, 28] : [11, 26, 29, 26, 20, 12]} closed fill={ink} />
      )}
      {style === 'day-night' && (reverse
        ? <Path data="M25 10 A11 11 0 1 0 29 27 A10 10 0 0 1 25 10Z" fill={ink} />
        : <><Circle x={20} y={20} radius={6} fill={ink} />
          {Array.from({ length: 8 }, (_, i) => (
            <Line key={i} x={20} y={20} rotation={i * 45} points={[0, 9, 0, 13]} stroke={ink} strokeWidth={2} lineCap="round" />
          ))}</>)}
      {style === 'mtg' && (reverse
        ? <Path data="M10 24 L12 13 L17 20 L20 9 L23 20 L28 13 L30 24 L25 29 H15Z" fill={ink} />
        : <Path data="M9 22 L11 12 L16 17 L20 14 L24 17 L29 12 L31 22 L25 27 L20 23 L15 27Z" fill={ink} />)}
    </Group>
  )
}
