/**
 * Prepared Creatures — split rules box: left prepared rules + right nested mini-spell.
 */
import Konva from 'konva'
import { memo, useEffect, useMemo, useState } from 'react'
import { Image, Layer, Shape, Text } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  getPreparedLeftRulesRect,
  getPreparedSpellColumnRect,
  getPreparedSpellNameBarRect,
  getPreparedSpellTextRect,
  getPreparedSpellTypeBarRect,
  layoutUsesPreparedChrome,
  PREPARED_DEFAULT_REMINDER,
} from '../../../authority/preparedLayoutAuthority'
import { getActiveLayoutCapabilitiesFromState } from '../../../authority/layoutRegistry'
import type { LayoutId } from '../../../authority/layoutTaxonomy'
import { getSymbolDataUrl } from '../../../authority/symbolAuthority'
import { useCardStore } from '../../../store/useCardStore'

const BODY_FONT = 'Plantin, Georgia, serif'

function fitText(text: string, width: number, height: number, preferredSize: number) {
  const measure = new Konva.Text({ text, width, fontFamily: BODY_FONT, wrap: 'word' })
  let fontSize = preferredSize
  for (; fontSize >= 15; fontSize--) {
    measure.fontSize(fontSize)
    if (measure.height() <= height) break
  }
  measure.destroy()
  return Math.max(fontSize, 15)
}

function PreparedChromeLayer() {
  const {
    currentLayout,
    activeLayout,
    cardText,
    preparedSpellName,
    preparedSpellManaCost,
    preparedSpellType,
    preparedSpellText,
  } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      cardText: s.cardData.cardText,
      preparedSpellName: s.cardData.preparedSpellName,
      preparedSpellManaCost: s.cardData.preparedSpellManaCost,
      preparedSpellType: s.cardData.preparedSpellType,
      preparedSpellText: s.cardData.preparedSpellText,
    }),
    shallow,
  )

  const caps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const enabled = caps.supportsPreparedChrome === true && layoutUsesPreparedChrome(activeLayout)

  const adventure = activeLayout.variant === 'adventure'
  const left = getPreparedLeftRulesRect()
  const right = getPreparedSpellColumnRect()
  const creatureRect = adventure ? right : left
  const spellColumn = adventure ? left : right
  const positionSpell = <T extends { x: number; width: number },>(rect: T): T =>
    ({ ...rect, x: spellColumn.x, width: spellColumn.width })
  const nameBar = positionSpell(getPreparedSpellNameBarRect())
  const typeBar = positionSpell(getPreparedSpellTypeBarRect())
  const spellTextR = positionSpell(getPreparedSpellTextRect())

  const preparedBody = String(cardText ?? '').trim() || (adventure ? '' : PREPARED_DEFAULT_REMINDER)
  const spellName = String(preparedSpellName ?? '').trim() || (adventure ? 'Adventure' : 'Spell Ability')
  const spellMana = String(preparedSpellManaCost ?? '').trim()
  const spellType = String(preparedSpellType ?? '').trim() || (adventure ? 'Sorcery — Adventure' : 'Sorcery')
  const spellBody = String(preparedSpellText ?? '').trim()

  const manaTokens = useMemo(() => adventure
    ? Array.from(spellMana.matchAll(/\{([^}]+)\}/g), (match) => match[1].toLowerCase().replaceAll('/', ''))
    : [], [adventure, spellMana])
  const [manaImages, setManaImages] = useState<HTMLImageElement[]>([])
  useEffect(() => {
    let active = true
    setManaImages([])
    Promise.all(manaTokens.map(async (token) => {
      const url = getSymbolDataUrl(token)
      if (!url) return null
      const image = new window.Image()
      image.src = url
      try {
        await image.decode()
        return image
      } catch {
        return null
      }
    })).then((images) => {
      if (active && images.every((image): image is HTMLImageElement => image !== null)) setManaImages(images)
    })
    return () => { active = false }
  }, [manaTokens])

  if (!enabled) return null

  const pad = 14
  const barPadX = 12
  const manaSize = manaImages.length > 0
    ? Math.min(nameBar.height * 0.58, nameBar.width * 0.46 / manaImages.length)
    : 0
  const nameWidth = adventure
    ? nameBar.width - barPadX * 2 - (manaSize * manaImages.length || (spellMana ? nameBar.width * 0.3 : 0))
    : nameBar.width * 0.62 - barPadX

  return (
    <Layer listening={false}>
      {/* Left prepared parchment */}
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          const r = 10
          c.beginPath()
          c.moveTo(creatureRect.x + r, creatureRect.y)
          c.arcTo(creatureRect.x + creatureRect.width, creatureRect.y, creatureRect.x + creatureRect.width, creatureRect.y + creatureRect.height, r)
          c.arcTo(creatureRect.x + creatureRect.width, creatureRect.y + creatureRect.height, creatureRect.x, creatureRect.y + creatureRect.height, r)
          c.arcTo(creatureRect.x, creatureRect.y + creatureRect.height, creatureRect.x, creatureRect.y, r)
          c.arcTo(creatureRect.x, creatureRect.y, creatureRect.x + creatureRect.width, creatureRect.y, r)
          c.closePath()
          c.fillStyle = adventure ? '#dfebf5' : '#f2efe8'
          c.fill()
          c.strokeStyle = 'rgba(60,50,40,0.22)'
          c.lineWidth = 1.5
          c.stroke()
        }}
      />
      <Text
        listening={false}
        x={creatureRect.x + pad}
        y={creatureRect.y + pad}
        width={creatureRect.width - pad * 2}
        height={creatureRect.height - pad * 2}
        text={preparedBody}
        fontFamily="Plantin, Georgia, serif"
        fontSize={adventure ? fitText(preparedBody, creatureRect.width - pad * 2, creatureRect.height - pad * 2, 52) : 30}
        fill="#1a1612"
        align="left"
        verticalAlign="top"
        wrap="word"
      />

      {/* Right mini-spell column outline */}
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          const x = nameBar.x
          const y = nameBar.y
          const w = nameBar.width
          const h = typeBar.y + typeBar.height + spellTextR.height - nameBar.y
          const r = 8
          c.beginPath()
          c.moveTo(x + r, y)
          c.arcTo(x + w, y, x + w, y + h, r)
          c.arcTo(x + w, y + h, x, y + h, r)
          c.arcTo(x, y + h, x, y, r)
          c.arcTo(x, y, x + w, y, r)
          c.closePath()
          c.fillStyle = '#d8d4cf'
          c.fill()
          c.strokeStyle = 'rgba(20,18,16,0.55)'
          c.lineWidth = 2
          c.stroke()
        }}
      />

      {/* Spell name bar */}
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          c.fillStyle = adventure ? '#365d84' : '#3a3836'
          c.fillRect(nameBar.x + 2, nameBar.y + 2, nameBar.width - 4, nameBar.height - 2)
        }}
      />
      <Text
        listening={false}
        x={nameBar.x + barPadX}
        y={nameBar.y}
        width={nameWidth}
        height={nameBar.height}
        text={spellName}
        fontFamily="Beleren, Georgia, serif"
        fontStyle="bold"
        fontSize={adventure ? 40 : 26}
        fill="#f4f0ea"
        align="left"
        verticalAlign="middle"
        wrap="none"
        ellipsis
      />
      {manaImages.length ? manaImages.map((image, index) => (
        <Image
          key={index}
          image={image}
          x={nameBar.x + nameBar.width - barPadX - (manaImages.length - index) * manaSize}
          y={nameBar.y + (nameBar.height - manaSize) / 2}
          width={manaSize}
          height={manaSize}
        />
      )) : (
      <Text
        listening={false}
        x={nameBar.x + nameBar.width * 0.58}
        y={nameBar.y}
        width={nameBar.width * 0.42 - barPadX}
        height={nameBar.height}
        text={spellMana || (adventure ? '' : '{0}')}
        fontFamily="Plantin, Georgia, serif"
        fontSize={24}
        fill="#f4f0ea"
        align="right"
        verticalAlign="middle"
        wrap="none"
      />

      )}

      {/* Spell type bar */}
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          c.fillStyle = adventure ? '#254766' : '#4a4744'
          c.fillRect(typeBar.x + 2, typeBar.y, typeBar.width - 4, typeBar.height)
        }}
      />
      <Text
        listening={false}
        x={typeBar.x + barPadX}
        y={typeBar.y}
        width={typeBar.width - barPadX * 2}
        height={typeBar.height}
        text={spellType}
        fontFamily="Beleren, Georgia, serif"
        fontStyle="bold"
        fontSize={adventure ? 34 : 22}
        fill="#f0ebe4"
        align="left"
        verticalAlign="middle"
        wrap="none"
        ellipsis
      />

      {/* Spell effect text */}
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          c.fillStyle = adventure ? '#c7dbea' : '#e8e4de'
          c.fillRect(spellTextR.x + 2, spellTextR.y, spellTextR.width - 4, spellTextR.height - 2)
        }}
      />
      <Text
        listening={false}
        x={spellTextR.x + pad}
        y={spellTextR.y + 10}
        width={spellTextR.width - pad * 2}
        height={spellTextR.height - 20}
        text={spellBody || (adventure ? '' : 'Spell effect…')}
        fontFamily="Plantin, Georgia, serif"
        fontSize={adventure ? fitText(spellBody, spellTextR.width - pad * 2, spellTextR.height - 20, 48) : 28}
        fill="#1a1612"
        align="left"
        verticalAlign="top"
        wrap="word"
      />
    </Layer>
  )
}

export default memo(PreparedChromeLayer)
