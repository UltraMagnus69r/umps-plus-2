import { Circle, Group, Line, Path } from 'react-konva'
import type { TransformStyle } from '../../../authority/pairedFaceRenderAuthority'

export default function TransformBadge({ x, y, size, style, reverse }: {
  x: number; y: number; size: number; style: TransformStyle; reverse: boolean
}) {
  const ink = '#faf9f5'
  return (
    <Group x={x} y={y} scaleX={size / 40} scaleY={size / 40} listening={false}>
      <Circle x={20} y={20} radius={19.8} fill="#171715" />
      <Circle x={20} y={20} radius={17.6} stroke={ink} strokeWidth={1.65} />
      <Circle x={20} y={20} radius={15.85} stroke="#55534f" strokeWidth={0.65} />
      {style === 'standard' && (
        <Path
          data="M11 25 Q9.5 25 10.4 23.5 L18.7 11 Q20 9 21.3 11 L29.6 23.5 Q30.5 25 29 25Z"
          x={reverse ? 40 : 0}
          y={reverse ? 40 : 0}
          rotation={reverse ? 180 : 0}
          fill={ink}
        />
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
