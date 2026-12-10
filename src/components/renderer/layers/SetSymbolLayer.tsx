import { memo, useEffect, useState } from 'react'
import { Group, Image, Layer } from 'react-konva'
import { shallow } from 'zustand/shallow'
import { getBattleSetSymbolRect } from '../../../authority/battleLayoutAuthority'
import { getStandardLayoutGeometry, SPELL_PRE_MODERN_SET_SYMBOL_SCALE, SPELL_PRE_MODERN_TYPE_LINE_STRIP_PADDING_PX, BEVEL_INSET } from '../../../authority/geometryAuthority'
import { getActiveLayoutCapabilitiesFromState, getActiveLayoutRegionsFromState, layoutRegionToStageRect } from '../../../authority/layoutRegistry'
import { resolveSetSymbolBoxPx } from '../../../authority/symbolAuthority'
import { useCardStore } from '../../../store/useCardStore'
import { loadExpansionSymbol, setSymbolFillFromRarity } from '../../../utils/setSymbolSvg'
import { getSpaceGothicSetSymbolSize } from '../../../authority/spaceGothicLayoutAuthority'
import { isBattleLayout, isSpaceGothicLayout, type LayoutId } from '../../../authority/layoutTaxonomy'
import { TYPE_LINE_BASE_HEIGHT_RATIO } from './textIconsShared'

/**
 * Module 5.2 — Scryfall CDN set symbol in the type-line slot (rarity-tinted).
 * Skipped when the user has uploaded a custom set icon (`setIconImage`).
 */
function SetSymbolLayer() {
  const hideExpansionSymbol = useCardStore((s) => s.cardData.hideExpansionSymbol)
  const { setCode, rarity, setIconImage, iconScale, currentLayout, activeLayout } = useCardStore(
    (s) => ({
      setCode: s.cardData.set,
      rarity: s.cardData.rarity,
      setIconImage: s.cardData.setIconImage,
      iconScale: s.cardData.iconScale,
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
    }),
    shallow,
  )

  const layoutCaps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const supportsPreModernFaceLayout = layoutCaps.supportsPreModernFaceLayout
  const setIconPad = getStandardLayoutGeometry().setIconPad
  const regions = getActiveLayoutRegionsFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const preModernFaceText = layoutCaps.supportsPreModernFooterLayout
  const artRect = layoutRegionToStageRect(regions.art)
  const typeRect = layoutRegionToStageRect(regions.typeLine)
  const setSymbolSize = resolveSetSymbolBoxPx(iconScale)
  const iconBoxS = isSpaceGothicLayout(activeLayout)
    ? getSpaceGothicSetSymbolSize(setSymbolSize, typeRect.height)
    : setSymbolSize * (supportsPreModernFaceLayout ? SPELL_PRE_MODERN_SET_SYMBOL_SCALE : 1)
  const layout = getStandardLayoutGeometry()
  const typeCapEstimate = Math.max(1, Math.floor(layout.typeH * TYPE_LINE_BASE_HEIGHT_RATIO))
  const spellPreModernTypeTextY = artRect.y + artRect.height + BEVEL_INSET + SPELL_PRE_MODERN_TYPE_LINE_STRIP_PADDING_PX
  const slotRightX = preModernFaceText ? artRect.x + artRect.width : typeRect.x + typeRect.width
  const battleSet = isBattleLayout(activeLayout) ? getBattleSetSymbolRect() : null
  const slot = battleSet
    ? {
        x: battleSet.x,
        y: battleSet.y,
        size: Math.min(battleSet.width, battleSet.height),
      }
    : {
        x: slotRightX - iconBoxS - setIconPad,
        y: supportsPreModernFaceLayout
          ? spellPreModernTypeTextY + (typeCapEstimate - iconBoxS) / 2
          : typeRect.y + (typeRect.height - iconBoxS) / 2,
        size: iconBoxS,
      }
  const fill = setSymbolFillFromRarity(rarity)

  const [symImg, setSymImg] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setSymImg(null)
    if (setIconImage || !setCode?.trim()) return
    void loadExpansionSymbol(setCode, fill).then((image) => {
      if (!cancelled) setSymImg(image)
    })
    return () => { cancelled = true }
  }, [setCode, setIconImage, fill])

  if (!symImg || (activeLayout.variant === 'pre-modern' && hideExpansionSymbol)) return null

  const nw = symImg.naturalWidth || 1
  const nh = symImg.naturalHeight || 1
  const scale = Math.min(slot.size / nw, slot.size / nh)
  const dw = nw * scale
  const dh = nh * scale

  return (
    <Layer listening={false} key={`scryfall-set-${iconBoxS}`}>
      <Group
        x={slot.x + (slot.size - dw) / 2}
        y={slot.y + (slot.size - dh) / 2}
        clipX={0}
        clipY={0}
        clipWidth={slot.size}
        clipHeight={slot.size}
        listening={false}
      >
        <Image
          image={symImg}
          x={0}
          y={0}
          width={dw}
          height={dh}
          listening={false}
          imageSmoothingEnabled={true}
        />
      </Group>
    </Layer>
  )
}

export default memo(SetSymbolLayer)
