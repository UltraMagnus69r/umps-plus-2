import { treatment, useReadability } from './Readability'
import { RulesFog } from './RulesFog'
import { resolvePreModernRulesTextBoxContrastReferenceHex, resolvePreModernRulesTextBoxPublicUrl } from '../../../data/preModernRulesTextBoxOptions'
import { resolveReadableInkOnPanel } from '../../../utils/rulesPanelColor'
import { memo, useMemo } from 'react'
import { Group, Image, Layer, Line, Rect, Shape, Text } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  getPreparedLeftRulesRect,
  getPreparedSpellColumnRect,
  type PreparedStageRect,
} from '../../../authority/preparedLayoutAuthority'
import {
  resolveTypographyFontFace,
  typographyPtToStagePx,
  TYPO_FLAVOR_PT_REF_PX,
  TYPO_RULES_PT_REF_PX,
} from '../../../authority/typographyAuthority'
import { useEffectiveTypographyFontKey } from '../../../hooks/useEffectiveTypographyFontKey'
import { useKonvaPublicImage } from '../../../hooks/useKonvaPublicImage'
import { BEVEL_INSET, getStandardLayoutGeometry } from '../../../authority/geometryAuthority'
import { getLayoutContract, layoutRegionToStageRect } from '../../../authority/layoutRegistry'
import { useCardStore } from '../../../store/useCardStore'
import { fitRichTextItemsInBand, fitSingleLineFontSize, measureTextWidth, resolveChunks } from './textIconsShared'

const PAD = 22
const PREPARED_PLATE_EXTENSION = 100
const BODY_INK = '#1a1612'

function PanelSymbol({ src, x, y, size }: { src: string; x: number; y: number; size: number }) {
  const image = useKonvaPublicImage(src)
  return image ? <Image image={image} x={x} y={y} width={size} height={size} /> : null
}

type Measure = (text: string, family: string, style: string, size: number) => number

function fitPanelCopy(text: string, rect: PreparedStageRect, measure: Measure,
  family: string, style: string, size: number, reminder: boolean) {
  const chunks = reminder
    ? text.split(/(\([^()]+\))/g).flatMap((part) => resolveChunks(part).map((chunk) =>
        chunk.kind === 'text' && part.startsWith('(') && part.endsWith(')')
          ? { ...chunk, italic: true }
          : chunk))
    : resolveChunks(text)
  return fitRichTextItemsInBand({
    chunks,
    originX: rect.x,
    originY: rect.y,
    maxWidth: rect.width,
    maxHeight: rect.height,
    maxFontSize: size,
    minFontSize: 14,
    fontFamily: family,
    fontStyle: style,
    measure,
    lineHeightRatio: 1.10,
  })
}

function PanelCopy({ field = 'rules', opacity, fit, rect, family, style, ink }: {
  opacity: number
  field?: 'rules' | 'flavor'
  fit: ReturnType<typeof fitPanelCopy>
  rect: PreparedStageRect
  family: string
  style: string
  ink: string
}) {
  const readability = useReadability()
  const layout = useCardStore(s => s.creatorLayoutPreview ?? s.cardData.layout)
  const manual = useCardStore(s => field === 'rules' ? s.cardData.rulesTypography.colorManual : s.cardData.flavorTypography.colorManual)
  const look = treatment(readability, field, layoutRegionToStageRect(getLayoutContract(layout).regions.art),
    rect, ink, manual, fit.fontSize, 1 - opacity)
  return (
    <Group clipX={rect.x} clipY={rect.y} clipWidth={rect.width} clipHeight={rect.height}>
      {look.backing}
      <RulesFog items={fit.items} size={fit.fontSize} ink={ink} opacity={look.opacity} />
      {fit.items.map((item, index) => item.kind === 'icon'
        ? <PanelSymbol key={index} src={item.dataUrl} x={item.x} y={item.y} size={item.size} />
        : <Text key={index} text={item.text} x={item.x} y={item.y} fontFamily={family}
            fontSize={fit.fontSize} fontStyle={item.fontStyle ?? style} {...look.props} />)}
    </Group>
  )
}

function BookPage({ rect, right, opacity, cool, green, materialImage, plain }: {
  rect: PreparedStageRect
  right: boolean
  opacity: number
  materialImage: HTMLImageElement | null
  plain: boolean
  cool: boolean
  green: boolean
}) {
  return <Shape listening={false} sceneFunc={(context) => {
    const ctx = context as unknown as CanvasRenderingContext2D
    const { x, y, width, height } = rect
    const spine = right ? x : x + width
    const edge = right ? x + width : x
    const direction = right ? 1 : -1
    for (let sheet = opacity === 1 ? 2 : 0; sheet >= 0; sheet--) {
      const bottom = y + height + sheet * 5
      ctx.beginPath()
      ctx.moveTo(spine, y + 14)
      ctx.bezierCurveTo(spine + direction * width * 0.24, y - 5, edge - direction * 23, y - 6, edge - direction * 8, y + 2)
      ctx.quadraticCurveTo(edge, y + 8, edge, y + 21)
      ctx.lineTo(edge, bottom - 14)
      ctx.quadraticCurveTo(edge, bottom, edge - direction * 16, bottom)
      ctx.bezierCurveTo(edge - direction * width * 0.30, bottom - 5, spine + direction * 38, bottom - 8, spine, bottom)
      ctx.closePath()
      if (opacity > 0) {
        const fill = ctx.createLinearGradient(spine, 0, edge, 0)
        fill.addColorStop(0, green ? '#769482' : cool ? '#8c9eae' : '#a39888')
        fill.addColorStop(0.12, green ? '#c7dacf' : cool ? '#d7e2ea' : '#e0d4bd')
        fill.addColorStop(0.40, green ? '#e0ede5' : cool ? '#e8eef1' : '#f7edd9')
        fill.addColorStop(1, green ? '#c3dacb' : cool ? '#c5d2dc' : '#e3d5b9')
        ctx.save()
        ctx.globalAlpha *= opacity
        if (!sheet && materialImage) {
          ctx.clip()
          ctx.drawImage(materialImage, x, y - 10, width, height + 10)
        } else {
          ctx.fillStyle = sheet ? '#bbb0a0' : plain ? '#ffffff' : fill
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.strokeStyle = sheet ? '#7b746d' : '#302e2d'
      ctx.lineWidth = sheet ? 2 : 4
      ctx.stroke()
    }
  }} />
}

function PreparedChromeLayer() {
  const name = useCardStore(s => s.cardData.nameTypography)
  const type = useCardStore(s => s.cardData.typeTypography)
  const nameFace = resolveTypographyFontFace(useEffectiveTypographyFontKey('nameTypography', name.fontKey), name.weight)
  const typeFace = resolveTypographyFontFace(useEffectiveTypographyFontKey('typeTypography', type.fontKey), type.weight)
  const { layout, opacity, material, cardText, flavorText, rules, flavor, spellName, spellCost, spellType, spellText } =
    useCardStore((s) => ({
      layout: s.creatorLayoutPreview ?? s.cardData.layout,
      opacity: s.cardData.rulesPanelTransparent ? s.cardData.rulesPanelOpacity / 100 : 1,
      material: s.cardData.rulesPanelMaterial,
      cardText: s.cardData.cardText,
      flavorText: s.cardData.flavorText,
      rules: s.cardData.rulesTypography,
      flavor: s.cardData.flavorTypography,
      spellName: s.cardData.preparedSpellName,
      spellCost: s.cardData.preparedSpellManaCost,
      spellType: s.cardData.preparedSpellType,
      spellText: s.cardData.preparedSpellText,
    }), shallow)
  const materialImage = useKonvaPublicImage(material ? resolvePreModernRulesTextBoxPublicUrl(material) : null)
  const rulesKey = useEffectiveTypographyFontKey('rulesTypography', rules.fontKey)
  const flavorKey = useEffectiveTypographyFontKey('flavorTypography', flavor.fontKey)
  const rulesFace = resolveTypographyFontFace(rulesKey, rules.weight)
  const flavorFace = resolveTypographyFontFace(flavorKey, flavor.weight)
  const ctx = useMemo(() => document.createElement('canvas').getContext('2d'), [])
  const measure = (text: string, family: string, style: string, size: number) =>
    measureTextWidth(ctx, text, family, style, size)

  const adventure = layout.variant === 'adventure'
  const typePlate = layoutRegionToStageRect(getLayoutContract(layout).regions.typeLine)
  const typeRight = typePlate.x + typePlate.width + BEVEL_INSET
  const typeRadius = getStandardLayoutGeometry().barRadius
  const left = getPreparedLeftRulesRect()
  const right = getPreparedSpellColumnRect()
  const main = adventure
    ? { ...right, x: right.x + 9, width: right.width - 9 }
    : { ...left, width: left.width - 10 }
  const spell = adventure
    ? { ...left, width: left.width + 8 }
    : { ...right, x: right.x - 10, y: right.y + 5, width: right.width + 10, height: right.height - 59 }
  const nameHeight = Math.round(spell.height * 0.16)
  const typeHeight = Math.round(spell.height * 0.14)
  const headerWidth = adventure ? spell.width : spell.width + Math.min(PREPARED_PLATE_EXTENSION, typeRight - (spell.x + spell.width) + 14)
  const nameRadius = Math.min(typeRadius, nameHeight / 2)
  const spellTypeRadius = Math.min(typeRadius, typeHeight / 2)
  const spellBodyY = spell.y + nameHeight + typeHeight
  const baseRulesSize = typographyPtToStagePx(rules.sizePt, TYPO_RULES_PT_REF_PX)
  const rulesSize = baseRulesSize * 1.34
  const flavorSize = typographyPtToStagePx(flavor.sizePt, TYPO_FLAVOR_PT_REF_PX) * 1.60
  const textBounds = { x: main.x + PAD, y: main.y + (adventure ? 44 : 26),
    width: main.width - PAD * 2, height: main.height - (adventure ? 70 : 50) }
  const hasFlavor = Boolean(flavorText.trim())
  const hasRules = Boolean(cardText.trim())
  const dividerSpace = adventure && hasRules && hasFlavor ? 32 : 0
  const insetTopPad = adventure ? PAD : PAD + 42
  const insetBody = { x: spell.x + PAD, y: spellBodyY + insetTopPad, width: spell.width - PAD * 2,
    height: spell.y + spell.height - spellBodyY - insetTopPad - PAD }
  const cost = resolveChunks(spellCost)
  const manaSize = Math.min(nameHeight * 0.65, spell.width * 0.43 / Math.max(1, cost.length))
  const nameWidth = headerWidth - PAD * 2 - (spellCost.trim() ? manaSize * cost.length + 8 : 0)
  const materialInk = material && opacity > 0.5 ? resolveReadableInkOnPanel(resolvePreModernRulesTextBoxContrastReferenceHex(material)) : BODY_INK
  const rulesInk = rules.colorManual ? rules.color : materialInk
  const heading = spellName.trim()
  const headingSize = fitSingleLineFontSize(ctx, { text: heading, fontFamily: nameFace.fontStack, fontStyle: nameFace.fontStyle, startSize: Math.min(nameHeight * 0.94, typographyPtToStagePx(name.sizePt, nameHeight * 0.64)), minSize: 15, maxWidth: nameWidth })
  const typeSize = fitSingleLineFontSize(ctx, { text: spellType, fontFamily: typeFace.fontStack, fontStyle: typeFace.fontStyle, startSize: Math.min(typeHeight * 0.94, typographyPtToStagePx(type.sizePt, typeHeight * 0.74)), minSize: 13, maxWidth: headerWidth - PAD * 2 })
  const flavorStyle = flavorFace.fontStyle
  const contentHeight = (fit: ReturnType<typeof fitPanelCopy>, y: number) =>
    fit.items.reduce((bottom, item) => Math.max(bottom, item.y - y + fit.lineHeightPx), 0)
  const flavorMeasure = fitPanelCopy(flavorText, { ...textBounds,
    height: textBounds.height * (hasRules ? 0.49 : 1) },
    measure, flavorFace.fontStack, flavorStyle, flavorSize, false)
  const flavorHeight = contentHeight(flavorMeasure, textBounds.y)
  const mainBody = { ...textBounds, height: textBounds.height - flavorHeight - dividerSpace }
  const mainFit = fitPanelCopy(cardText, mainBody, measure, rulesFace.fontStack, rulesFace.fontStyle, rulesSize, true)
  const rulesBottom = mainBody.y + contentHeight(mainFit, mainBody.y)
  const flavorY = adventure
    ? Math.max(rulesBottom + dividerSpace, mainBody.y + mainBody.height - 46)
    : rulesBottom + (hasRules && hasFlavor ? 10 : 0)
  const flavorBody = { ...textBounds, y: flavorY, height: Math.max(1, textBounds.y + textBounds.height - flavorY) }
  const flavorFit = fitPanelCopy(flavorText, flavorBody, measure, flavorFace.fontStack, flavorStyle, flavorMeasure.fontSize, false)
  const greenSpell = !adventure && /\{G\}/i.test(spellCost)
  const spellFit = fitPanelCopy(spellText, insetBody, measure, rulesFace.fontStack, rulesFace.fontStyle, rulesSize, true)

  return (
    <Layer listening={false}>
      <BookPage rect={main} right={adventure} opacity={opacity} materialImage={materialImage} plain={material === 'none'} cool={adventure} green={greenSpell} />
      <BookPage rect={spell} right={!adventure} opacity={opacity} materialImage={materialImage} plain={material === 'none'} cool={adventure} green={greenSpell} />
      <PanelCopy opacity={opacity} fit={mainFit} rect={mainBody} family={rulesFace.fontStack} style={rulesFace.fontStyle} ink={rulesInk} />
      {dividerSpace > 0 && (
        <Line points={[flavorBody.x, flavorY - 15, flavorBody.x + flavorBody.width * 0.72, flavorY - 15]}
          stroke="#443c3c" strokeWidth={3} opacity={0.65} />
      )}
      {hasFlavor && (
        <PanelCopy field="flavor" opacity={opacity} fit={flavorFit} rect={flavorBody} family={flavorFace.fontStack} style={flavorStyle}
          ink={flavor.colorManual ? flavor.color : materialInk} />
      )}

      <Rect x={spell.x} y={spell.y} width={headerWidth} height={nameHeight}
        fillLinearGradientStartPoint={{ x: 0, y: 0 }} fillLinearGradientEndPoint={{ x: headerWidth, y: nameHeight }}
        fillLinearGradientColorStops={adventure ? [0, '#a5adb3', 0.65, '#68717a', 1, '#464c55'] : greenSpell
          ? [0, '#458263', 0.55, '#215942', 1, '#143e31'] : [0, '#655d59', 0.5, '#504944', 1, '#302c2b']}
        stroke="#211e1a" strokeWidth={4}
        cornerRadius={adventure ? [9, 17, 5, 0] : [4, nameRadius, nameRadius, 4]} />
      <Text text={heading} x={spell.x + PAD} y={spell.y} width={nameWidth} height={nameHeight}
        verticalAlign="middle" fontSize={headingSize} fontFamily={nameFace.fontStack} fontStyle={nameFace.fontStyle}
        fill={name.colorManual ? name.color : '#fff9ef'} wrap="none" ellipsis />
      {cost.map((chunk, index) => {
        const x = spell.x + headerWidth - PAD - (adventure ? 0 : 7) - (cost.length - index) * manaSize
        const y = spell.y + (nameHeight - manaSize) / 2
        return chunk.kind === 'icon'
          ? <PanelSymbol key={index} src={chunk.dataUrl} x={x} y={y} size={manaSize} />
          : <Text key={index} text={chunk.value} x={x} y={y} width={manaSize} height={manaSize}
              verticalAlign="middle" fontSize={manaSize * 0.48} fill="#fff9ef" ellipsis wrap="none" />
      })}
      <Rect x={spell.x} y={spell.y + nameHeight} width={headerWidth} height={typeHeight}
        fill={adventure ? '#636b74' : greenSpell ? '#194536' : '#39312e'} stroke="#211e1a" strokeWidth={3}
        cornerRadius={adventure ? [3, 12, 7, 0] : [4, spellTypeRadius, spellTypeRadius, 4]} />
      <Text text={spellType} x={spell.x + PAD} y={spell.y + nameHeight} width={headerWidth - PAD * 2}
        height={typeHeight} verticalAlign="middle" fontSize={typeSize} fontFamily={typeFace.fontStack}
        fontStyle={typeFace.fontStyle} fill={type.colorManual ? type.color : '#fff9ef'} wrap="none" ellipsis />
      <PanelCopy opacity={opacity} fit={spellFit} rect={insetBody} family={rulesFace.fontStack} style={rulesFace.fontStyle} ink={rulesInk} />
    </Layer>
  )
}

export default memo(PreparedChromeLayer)
