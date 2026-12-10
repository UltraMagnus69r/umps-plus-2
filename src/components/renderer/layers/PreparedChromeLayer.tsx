import { memo, useMemo } from 'react'
import { Group, Image, Layer, Rect, Text } from 'react-konva'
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
import { useCardStore } from '../../../store/useCardStore'
import { fitRichTextItemsInBand, fitSingleLineFontSize, measureTextWidth, resolveChunks } from './textIconsShared'

const PAD = 14
const HEADING_FONT = 'Beleren, Georgia, serif'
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
    lineHeightRatio: 1.14,
  })
}

function PanelCopy({ fit, rect, family, style, ink }: {
  fit: ReturnType<typeof fitPanelCopy>
  rect: PreparedStageRect
  family: string
  style: string
  ink: string
}) {
  return (
    <Group clipX={rect.x} clipY={rect.y} clipWidth={rect.width} clipHeight={rect.height}>
      {fit.items.map((item, index) => item.kind === 'icon'
        ? <PanelSymbol key={index} src={item.dataUrl} x={item.x} y={item.y} size={item.size} />
        : <Text key={index} text={item.text} x={item.x} y={item.y} fontFamily={family}
            fontSize={fit.fontSize} fontStyle={item.fontStyle ?? style} fill={ink} />)}
    </Group>
  )
}

function PreparedChromeLayer() {
  const { adventure, cardText, flavorText, rules, flavor, spellName, spellCost, spellType, spellText } =
    useCardStore((s) => ({
      adventure: (s.creatorLayoutPreview ?? s.cardData.layout).variant === 'adventure',
      cardText: s.cardData.cardText,
      flavorText: s.cardData.flavorText,
      rules: s.cardData.rulesTypography,
      flavor: s.cardData.flavorTypography,
      spellName: s.cardData.preparedSpellName,
      spellCost: s.cardData.preparedSpellManaCost,
      spellType: s.cardData.preparedSpellType,
      spellText: s.cardData.preparedSpellText,
    }), shallow)
  const rulesKey = useEffectiveTypographyFontKey('rulesTypography', rules.fontKey)
  const flavorKey = useEffectiveTypographyFontKey('flavorTypography', flavor.fontKey)
  const rulesFace = resolveTypographyFontFace(rulesKey, rules.weight)
  const flavorFace = resolveTypographyFontFace(flavorKey, flavor.weight)
  const ctx = useMemo(() => document.createElement('canvas').getContext('2d'), [])
  const measure = (text: string, family: string, style: string, size: number) =>
    measureTextWidth(ctx, text, family, style, size)

  const left = getPreparedLeftRulesRect()
  const right = getPreparedSpellColumnRect()
  const main = adventure ? right : left
  const spell = adventure ? left : { ...right, y: right.y + 5, height: right.height - 47 }
  const nameHeight = Math.round(spell.height * 0.17)
  const typeHeight = Math.round(spell.height * 0.12)
  const spellBodyY = spell.y + nameHeight + typeHeight
  const baseRulesSize = typographyPtToStagePx(rules.sizePt, TYPO_RULES_PT_REF_PX)
  const rulesSize = Math.min(58, baseRulesSize)
  const flavorSize = Math.min(43, typographyPtToStagePx(flavor.sizePt, TYPO_FLAVOR_PT_REF_PX))
  const flavorHeight = flavorText.trim() ? Math.min(main.height * 0.34, Math.ceil(flavorSize * 2.7)) : 0
  const mainBody = { x: main.x + PAD, y: main.y + PAD, width: main.width - PAD * 2,
    height: main.height - PAD * 2 - flavorHeight - (adventure ? 15 : 0) }
  const insetBody = { x: spell.x + PAD, y: spellBodyY + PAD, width: spell.width - PAD * 2,
    height: spell.y + spell.height - spellBodyY - PAD * 2 }
  const cost = resolveChunks(spellCost)
  const manaSize = Math.min(nameHeight * 0.65, spell.width * 0.43 / Math.max(1, cost.length))
  const nameWidth = spell.width - PAD * 2 - (spellCost.trim() ? manaSize * cost.length + 8 : 0)
  const rulesInk = rules.colorManual ? rules.color : BODY_INK
  const heading = spellName.trim()
  const headingSize = fitSingleLineFontSize(ctx, heading, HEADING_FONT, 'bold', nameHeight * 0.55, 15, nameWidth)
  const typeSize = fitSingleLineFontSize(ctx, spellType, HEADING_FONT, 'bold', typeHeight * 0.64, 13, spell.width - PAD * 2)
  const flavorStyle = flavorFace.fontStyle.includes('italic') ? flavorFace.fontStyle
    : flavorFace.fontStyle === 'bold' ? 'italic bold' : 'italic'

  const mainFit = fitPanelCopy(cardText, mainBody, measure, rulesFace.fontStack, rulesFace.fontStyle, rulesSize, true)
  const inkBottom = mainFit.items.reduce((bottom, item) =>
    Math.max(bottom, item.y + (item.kind === 'icon' ? item.size : mainFit.fontSize)), mainBody.y)
  const flavorY = inkBottom + (cardText.trim() ? Math.round(flavorSize * 0.42) : 0)
  const flavorBody = { ...mainBody, y: flavorY,
    height: Math.max(1, mainBody.y + mainBody.height + flavorHeight - flavorY) }
  const flavorFit = fitPanelCopy(flavorText, flavorBody, measure, flavorFace.fontStack, flavorStyle, flavorSize, false)
  const spellFit = fitPanelCopy(spellText, insetBody, measure, rulesFace.fontStack, rulesFace.fontStyle, rulesSize, true)

  return (
    <Layer listening={false}>
      <Rect {...main} name="main-rules-panel" fill={adventure ? '#edf1ef' : '#f2efe8'}
        stroke="#625950" strokeWidth={2} cornerRadius={5} />
      <PanelCopy fit={mainFit} rect={mainBody} family={rulesFace.fontStack} style={rulesFace.fontStyle} ink={rulesInk} />
      {flavorHeight > 0 && (
        <PanelCopy fit={flavorFit} rect={flavorBody} family={flavorFace.fontStack} style={flavorStyle}
          ink={flavor.colorManual ? flavor.color : BODY_INK} />
      )}

      <Rect {...spell} name="inset-spell-panel" fill={adventure ? '#d7e5ee' : '#e8e4de'}
        stroke="#625950" strokeWidth={3} cornerRadius={8} />
      <Rect x={spell.x} y={spell.y} width={spell.width} height={nameHeight}
        fill={adventure ? '#365d84' : '#504944'} stroke="#211e1a" strokeWidth={3}
        cornerRadius={adventure ? [7, 7, 0, 0] : [6, 24, 24, 6]} />
      <Text text={heading} x={spell.x + PAD} y={spell.y} width={nameWidth} height={nameHeight}
        verticalAlign="middle" fontSize={headingSize} fontFamily={HEADING_FONT} fontStyle="bold"
        fill="#fff9ef" wrap="none" ellipsis />
      {cost.map((chunk, index) => {
        const x = spell.x + spell.width - PAD - (cost.length - index) * manaSize
        const y = spell.y + (nameHeight - manaSize) / 2
        return chunk.kind === 'icon'
          ? <PanelSymbol key={index} src={chunk.dataUrl} x={x} y={y} size={manaSize} />
          : <Text key={index} text={chunk.value} x={x} y={y} width={manaSize} height={manaSize}
              verticalAlign="middle" fontSize={manaSize * 0.48} fill="#fff9ef" ellipsis wrap="none" />
      })}
      <Rect x={spell.x} y={spell.y + nameHeight} width={spell.width} height={typeHeight}
        fill={adventure ? '#254766' : '#39312e'} stroke="#211e1a" strokeWidth={3}
        cornerRadius={adventure ? 0 : [6, 18, 18, 6]} />
      <Text text={spellType} x={spell.x + PAD} y={spell.y + nameHeight} width={spell.width - PAD * 2}
        height={typeHeight} verticalAlign="middle" fontSize={typeSize} fontFamily={HEADING_FONT}
        fontStyle="bold" fill="#fff9ef" wrap="none" ellipsis />
      <PanelCopy fit={spellFit} rect={insetBody} family={rulesFace.fontStack} style={rulesFace.fontStyle} ink={rulesInk} />
    </Layer>
  )
}

export default memo(PreparedChromeLayer)
