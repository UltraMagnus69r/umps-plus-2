import { memo } from 'react'
import { Group, Layer, Rect, Text } from 'react-konva'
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
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import { getFontStack } from '../../../authority/typographyAuthority'
import { useCardStore } from '../../../store/useCardStore'

const TEXT_SHADOW_OFFSET = { x: 1, y: 1 }

/**
 * Secondary name — over the art window, under the nameplate, clipped to the art region.
 * Mounted for every layout (including PKMN); chrome structure is unchanged.
 */
function SecondaryNameLayer() {
  const {
    currentLayout,
    activeLayout,
    secondaryName,
    showSecondaryName,
    secondaryNameFontSize,
    secondaryNameAlign,
    secondaryNameLightText,
    secondaryNamePlate,
  } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      secondaryName: s.cardData.secondaryName,
      showSecondaryName: s.cardData.showSecondaryName,
      secondaryNameFontSize: s.cardData.secondaryNameFontSize,
      secondaryNameAlign: s.cardData.secondaryNameAlign,
      secondaryNameLightText: s.cardData.secondaryNameLightText,
      secondaryNamePlate: s.cardData.secondaryNamePlate,
    }),
    shallow,
  )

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
  const textInk = secondaryNameLightText ? '#fff' : '#111'
  const plateFill = secondaryNameLightText ? '#171b1a' : '#faf6e9'
  const plateWidth = seat.width * 0.62
  const plateX = seat.x + (seat.width - plateWidth) / 2
  const platePadding = Math.min(18, plateWidth * 0.12)

  return (
    <Layer listening={false}>
      <Group
        listening={false}
        clipX={artR.x}
        clipY={artR.y}
        clipWidth={artR.width}
        clipHeight={artR.height}
      >
        {secondaryNamePlate && (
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
          x={secondaryNamePlate ? plateX + platePadding : seat.x}
          y={seat.y}
          width={secondaryNamePlate ? plateWidth - platePadding * 2 : seat.width}
          height={seat.height}
          fontFamily={getFontStack('NAME')}
          fontStyle="bold"
          fontSize={fontSize}
          align={secondaryNamePlate ? 'center' : align}
          wrap={secondaryNamePlate ? 'none' : 'word'}
          ellipsis={secondaryNamePlate}
          fill={textInk}
          stroke={secondaryNameLightText ? '#111' : '#fff'}
          strokeWidth={secondaryNamePlate ? 0 : 2}
          shadowColor={secondaryNameLightText ? '#000' : '#fff'}
          shadowEnabled={!secondaryNamePlate}
          shadowBlur={4}
          shadowOffset={TEXT_SHADOW_OFFSET}
          listening={false}
          verticalAlign={secondaryNamePlate ? 'middle' : 'top'}
        />
      </Group>
    </Layer>
  )
}

export default memo(SecondaryNameLayer)
