import { Shape } from 'react-konva'

import { RARITY_COLORS, type CanonicalRarity } from '../../../../rarityAuthority'

const metals: Partial<Record<CanonicalRarity, [string, string, string]>> = {
  common: ['#101116', '#414550', '#939bad'],
  uncommon: ['#566477', '#bacadb', '#f9ffff'],
  rare: ['#795015', '#e0ac39', '#fff4b2'],
  mythic: ['#791e12', '#ed561b', '#ffc677'],
}

/** Foil is drawn in card coordinates so preview and print exports use the same facets. */
export default function FoilStamp({ x, y, width, height, triangle, rarity }: {
  x: number
  y: number
  width: number
  height: number
  triangle: boolean
  rarity: CanonicalRarity
}) {
  return <Shape x={x} y={y} listening={false} sceneFunc={(context) => {
    const ctx = context as unknown as CanvasRenderingContext2D
    const rx = width / 2
    const ry = height / 2
    const path = (scale: number) => {
      ctx.beginPath()
      if (triangle) {
        ctx.moveTo(-rx * scale, -ry * 0.60 * scale)
        ctx.lineTo(rx * scale, -ry * 0.60 * scale)
        ctx.lineTo(0, ry * 0.99 * scale)
        ctx.closePath()
      } else {
        ctx.ellipse(0, 0, rx * scale, ry * scale, 0, 0, Math.PI * 2)
      }
    }

    path(1.23)
    ctx.fillStyle = '#111013'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = '#2d2a2c'
    ctx.stroke()

    path(1)
    const foil = ctx.createLinearGradient(-rx, -ry, rx, ry)
    const [shadow, metal, highlight] = metals[rarity] ?? ['#373149', RARITY_COLORS[rarity], '#ffffff']
    for (const [stop, color] of [
      [0, shadow], [0.19, metal], [0.36, highlight], [0.56, shadow],
      [0.72, metal], [0.84, highlight], [1, shadow],
    ] as const) foil.addColorStop(stop, color)
    ctx.fillStyle = foil
    ctx.fill()
    ctx.save()
    ctx.clip()

    const colors = ['#ffffff', metal, '#d1e8de', shadow, '#130f29', highlight]
    for (let index = 0; index < 22; index++) {
      const dx = ((index * 43) % 113) / 56 - 1
      const dy = ((index * 67) % 109) / 54 - 1
      const fx = dx * rx
      const fy = dy * ry
      const length = 0.19 + (index % 6) * 0.095
      ctx.globalAlpha = 0.19 + (index % 4) * 0.13
      ctx.fillStyle = colors[index % colors.length]
      ctx.beginPath()
      ctx.moveTo(fx - rx * 0.17, fy - ry * 0.38)
      ctx.lineTo(fx + rx * length, fy)
      ctx.lineTo(fx + rx * 0.08, fy + ry * 0.58)
      ctx.lineTo(fx - rx * length, fy + ry * 0.12)
      ctx.closePath()
      ctx.fill()
    }
    const glint = ctx.createLinearGradient(-rx, -ry, rx, ry)
    glint.addColorStop(0.25, 'transparent')
    glint.addColorStop(0.47, 'rgba(255,255,245,0.56)')
    glint.addColorStop(0.65, 'transparent')
    ctx.globalAlpha = 1
    ctx.fillStyle = glint
    ctx.fillRect(-rx, -ry, width, height)
    ctx.restore()

    path(1)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#e1dfdd'
    ctx.stroke()
  }} />
}
