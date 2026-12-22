import { treatment, useReadability } from './Readability'
import { nameRowGeometry } from '../../../authority/nameRowGeometry'
import Konva from 'konva'
import { memo } from 'react'
import { Group, Layer, Shape, Text } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  getActiveLayoutArtRectFromState,
  getActiveLayoutCapabilitiesFromState,
  getActiveLayoutRegionsFromState,
  layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import { getPlaneswalkerModernV2ArtInnerRect } from '../../../authority/planeswalkerModernV2LayoutAuthority'
import {
  getSecondaryNameSeatRect,
  normalizeSecondaryNameAlign,
  normalizeSecondaryNameFontSize,
} from '../../../authority/secondaryNameAuthority'
import { SPACE_GOTHIC_TREATMENT_INKS } from '../../../authority/spaceGothicTreatments'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import { resolveTypographyFontFace, resolveTypographyInkColor } from '../../../authority/typographyAuthority'
import { getSpaceGothicSecondaryNameClearanceY, SPACE_GOTHIC_FRAME_TRIM_RECT } from '../../../authority/spaceGothicLayoutAuthority'
import { useEffectiveTypographyFontKey } from '../../../hooks/useEffectiveTypographyFontKey'
import { resolveReadableInkOnPanel } from '../../../utils/rulesPanelColor'
import { createBoxPanelInnerFillStyle } from '../../../authority/boxPanelFillAuthority'
import { createPanelTexturePattern, effectivePanelBackground, isUploadedCrownTexture } from '../../../authority/panelBackgroundAuthority'
import { usePanelBackgroundImage } from '../../../hooks/usePanelBackgroundImage'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'


/**
 * Secondary name — over the art window, under the nameplate, clipped to the art region.
 * Mounted for every layout (including PKMN); chrome structure is unchanged.
 */
function SecondaryNameLayer() {
  const readability = useReadability()
  const pairedFace = useCardStore((s) => s.cardData.pairedFace)
  const transformStyle = useCardStore((s) => s.cardData.transformStyle)
  const gothicTreatment = useCardStore((s) => s.creatorStylePreview.spaceGothicTreatment ?? s.cardData.spaceGothicTreatment)
  const {
    currentLayout,
    activeLayout,
    secondaryName,
    showSecondaryName,
    secondaryNameFontSize,
    secondaryNameTypography,
    secondaryNameAlign,
    secondaryNameLightText,
    secondaryNamePlate,
    secondaryNameAttachedPlate, plateShape, background, frameStroke, italic,
  } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      secondaryName: s.cardData.secondaryName,
      showSecondaryName: s.cardData.showSecondaryName,
      secondaryNameFontSize: s.cardData.secondaryNameFontSize,
      secondaryNameTypography: s.cardData.secondaryNameTypography,
      secondaryNameAlign: s.cardData.secondaryNameAlign,
      secondaryNameLightText: s.cardData.secondaryNameLightText,
      secondaryNameAttachedPlate: s.cardData.secondaryNameAttachedPlate,
      secondaryNamePlate: s.cardData.secondaryNamePlate,
      italic: s.cardData.secondaryNameItalic,
      plateShape: s.cardData.secondaryNamePlateShape,
      background: effectivePanelBackground('secondaryNameBackground', s.cardData.secondaryNameBackground, s.panelBackgroundPreview),
      frameStroke: resolveProceduralIdentity(
        s.cardData.typeLine, s.cardData.colorIdentity, s.cardData.name,
        s.cardData.manaCost, s.autoColorEnabled, s.manualColorKey, s.manualColorHex1,
        s.manualColorHex2, s.manualColorHex3, s.manualColorHex4, s.manualColorHex5, s.manualColorCount,
      ).stroke,
    }),
    shallow,
  )

  const fontKey = useEffectiveTypographyFontKey('secondaryNameTypography', secondaryNameTypography.fontKey)

  const texture = usePanelBackgroundImage(background)

  if (!showSecondaryName || !String(secondaryName ?? '').trim()) {
    return null
  }

  const caps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const artR = caps.supportsPlaneswalkerModernV2Layout
    ? getPlaneswalkerModernV2ArtInnerRect()
    : getActiveLayoutArtRectFromState({
        currentLayout,
        cardData: { layout: activeLayout },
      })
  const nameBarRect = layoutRegionToStageRect(
    getActiveLayoutRegionsFromState({
      currentLayout,
      cardData: { layout: activeLayout },
    }).nameBar,
  )

  const fontSize = normalizeSecondaryNameFontSize(secondaryNameFontSize)
  const align = normalizeSecondaryNameAlign(secondaryNameAlign)
  const seat = getSecondaryNameSeatRect(artR, nameBarRect, fontSize)
  if (activeLayout.family === 'space-gothic') {
    seat.y = Math.max(seat.y, getSpaceGothicSecondaryNameClearanceY(activeLayout.variant))
    const frame = SPACE_GOTHIC_FRAME_TRIM_RECT
    const inset = frame.width * 0.12
    seat.x = frame.x + inset
    seat.width = frame.width - inset * 2
  }
  const { fontStack, fontStyle: weightStyle } = resolveTypographyFontFace(fontKey, secondaryNameTypography.weight)
  const fontStyle = italic && !weightStyle.includes('italic')
    ? weightStyle === 'normal' ? 'italic' : `italic ${weightStyle}`
    : weightStyle
  const textInk = resolveTypographyInkColor(secondaryNameTypography, secondaryNameLightText ? '#ffffff' : '#000000')
  const contrast = resolveReadableInkOnPanel(textInk)
  const plateFill = secondaryNameTypography.colorManual ? contrast : secondaryNameLightText ? '#171b1a' : '#faf6e9'
  const hasPlate = secondaryNamePlate || secondaryNameAttachedPlate
  if (!hasPlate && align === 'left') {
    const { nameTextX } = nameRowGeometry(nameBarRect, artR.x, activeLayout, caps, pairedFace, transformStyle)
    // 24 stage pixels is about 1 mm at 600 dpi. Keep the existing right edge.
    const inset = Math.max(0, nameTextX + 24 - seat.x)
    seat.x += inset
    seat.width = Math.max(1, seat.width - inset)
  }
  const measuredWidth = new Konva.Text({ text: secondaryName, fontFamily: fontStack, fontStyle, fontSize }).getTextWidth()
  const inkWidth = Math.min(seat.width, measuredWidth)
  const inkX = seat.x + (seat.width - inkWidth) * (align === 'right' ? 1 : align === 'center' ? 0.5 : 0)
  const look = treatment(readability, 'secondary', artR, { x: inkX, y: seat.y, width: inkWidth, height: fontSize },
    textInk, secondaryNameTypography.colorManual, fontSize, hasPlate ? 0 : 1)
  const plateWidth = secondaryNameAttachedPlate
    ? Math.min(seat.width * 0.83, Math.max(seat.width * 0.25, measuredWidth + fontSize * 1.6))
    : Math.min(seat.width * 0.9, Math.max(seat.width * 0.4, measuredWidth + fontSize * 2))
  if (secondaryNameAttachedPlate && activeLayout.family !== 'space-gothic') {
    seat.y -= Math.min(8, seat.y - artR.y)
  }
  const plateX = seat.x + (seat.width - plateWidth) / 2
  const platePadding = Math.min(18, plateWidth * 0.12)
  const neckY = nameBarRect.y + nameBarRect.height
  const plateStroke = activeLayout.family === 'space-gothic'
    ? gothicTreatment === 'original' ? '#b3975c' : SPACE_GOTHIC_TREATMENT_INKS[gothicTreatment].trim
    : frameStroke
  const outline = {
    classic: secondaryNameAttachedPlate ? 'M 0 0 H 100 L 97 100 H 3 Z' : 'M 2 0 H 98 Q 100 0 100 12 V 88 Q 100 100 98 100 H 2 Q 0 100 0 88 V 12 Q 0 0 2 0 Z',
    ribbon: 'M 0 0 H 100 L 96 50 L 100 100 H 0 L 4 50 Z',
    shield: 'M 4 0 H 96 L 100 25 L 95 78 L 50 100 L 5 78 L 0 25 Z',
    scalloped: 'M 4 0 H 96 Q 96 23 100 29 V 71 Q 96 77 96 100 H 4 Q 4 77 0 71 V 29 Q 4 23 4 0 Z',
  }[plateShape]

  return (
    <Layer listening={false}>
      {hasPlate && (
        <Shape x={plateX} y={seat.y} sceneFunc={(context) => {
          const ctx = context as unknown as CanvasRenderingContext2D
          const path = new Path2D()
          path.addPath(new Path2D(outline), new DOMMatrix().scale(plateWidth / 100, seat.height / 100))
          if (secondaryNameAttachedPlate && seat.y > neckY) {
            const neckInset = plateWidth * 0.2
            path.rect(neckInset, neckY - seat.y, plateWidth - neckInset * 2, seat.y - neckY)
          }
          ctx.fillStyle = texture && isUploadedCrownTexture(background)
            ? createPanelTexturePattern(ctx, plateWidth, seat.height, texture, 0)
            : createBoxPanelInnerFillStyle(ctx, plateWidth, seat.height, background || plateFill,
                false, 'vertical', 100, false, texture, false, 0)
          ctx.fill(path)
          ctx.lineJoin = 'round'
          ctx.strokeStyle = plateStroke
          ctx.lineWidth = 5
          ctx.stroke(path)
        }} />
      )}
      <Group
        listening={false}
        clipX={artR.x}
        clipY={artR.y}
        clipWidth={artR.width}
        clipHeight={artR.height}
      >
        {look.backing}
        <Text
          text={secondaryName}
          x={hasPlate ? plateX + platePadding : seat.x}
          y={seat.y}
          width={hasPlate ? plateWidth - platePadding * 2 : seat.width}
          height={seat.height}
          fontFamily={fontStack}
          fontStyle={fontStyle}
          fontSize={fontSize}
          align={hasPlate ? 'center' : align}
          wrap="none"
          ellipsis
          {...look.props}
          listening={false}
          verticalAlign={hasPlate ? 'middle' : 'top'}
        />
      </Group>
    </Layer>
  )
}

export default memo(SecondaryNameLayer)
