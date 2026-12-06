import Konva from 'konva'
import { memo } from 'react'
import { Group, Layer, Line, Rect, Text } from 'react-konva'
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
import { useCardStore } from '../../../store/useCardStore'

const TEXT_SHADOW_OFFSET = { x: 1, y: 1 }

/**
 * Secondary name — over the art window, under the nameplate, clipped to the art region.
 * Mounted for every layout (including PKMN); chrome structure is unchanged.
 */
function SecondaryNameLayer() {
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
    secondaryNameAttachedPlate,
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
    }),
    shallow,
  )

  const fontKey = useEffectiveTypographyFontKey('secondaryNameTypography', secondaryNameTypography.fontKey)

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
  const { fontStack, fontStyle } = resolveTypographyFontFace(fontKey, secondaryNameTypography.weight)
  const textInk = resolveTypographyInkColor(secondaryNameTypography, secondaryNameLightText ? '#fff' : '#111')
  const contrast = resolveReadableInkOnPanel(textInk)
  const plateFill = secondaryNameTypography.colorManual ? contrast : secondaryNameLightText ? '#171b1a' : '#faf6e9'
  const hasPlate = secondaryNamePlate || secondaryNameAttachedPlate
  const measuredWidth = secondaryNameAttachedPlate
    ? new Konva.Text({ text: secondaryName, fontFamily: fontStack, fontStyle, fontSize }).getTextWidth()
    : 0
  const plateWidth = secondaryNameAttachedPlate
    ? Math.min(seat.width * 0.83, Math.max(seat.width * 0.25, measuredWidth + fontSize * 1.6))
    : seat.width * 0.62
  if (secondaryNameAttachedPlate && activeLayout.family !== 'space-gothic') {
    seat.y -= Math.min(8, seat.y - artR.y)
  }
  const plateX = seat.x + (seat.width - plateWidth) / 2
  const platePadding = Math.min(18, plateWidth * 0.12)
  const neckWidth = Math.min(plateWidth * 0.66, seat.width * 0.35)
  const neckX = plateX + (plateWidth - neckWidth) / 2
  const neckY = nameBarRect.y + nameBarRect.height
  const plateStroke = activeLayout.family === 'space-gothic'
    ? gothicTreatment === 'original' ? '#b3975c' : SPACE_GOTHIC_TREATMENT_INKS[gothicTreatment].trim
    : textInk

  return (
    <Layer listening={false}>
      {secondaryNameAttachedPlate && seat.y > neckY && (
        <Line
          points={[neckX, neckY, neckX, seat.y, neckX + neckWidth, seat.y, neckX + neckWidth, neckY]}
          fill={plateFill}
          stroke={plateStroke}
          strokeWidth={3}
          closed
        />
      )}
      <Group
        listening={false}
        clipX={artR.x}
        clipY={artR.y}
        clipWidth={artR.width}
        clipHeight={artR.height}
      >
        {secondaryNameAttachedPlate ? (
          <Line
            x={plateX}
            y={seat.y}
            points={[0, 0, plateWidth, 0, plateWidth - 20, seat.height, 20, seat.height]}
            closed
            fill={plateFill}
            stroke={plateStroke}
            strokeWidth={3}
          />
        ) : secondaryNamePlate && (
          <Rect
            x={plateX}
            y={seat.y}
            width={plateWidth}
            height={seat.height}
            cornerRadius={8}
            fill={plateFill}
            stroke={textInk}
            strokeWidth={3}
          />
        )}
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
          wrap={hasPlate ? 'none' : 'word'}
          ellipsis={hasPlate}
          fill={textInk}
          stroke={contrast}
          strokeWidth={hasPlate ? 0 : 2}
          shadowColor={contrast}
          shadowEnabled={!hasPlate}
          shadowBlur={4}
          shadowOffset={TEXT_SHADOW_OFFSET}
          listening={false}
          verticalAlign={hasPlate ? 'middle' : 'top'}
        />
      </Group>
    </Layer>
  )
}

export default memo(SecondaryNameLayer)
