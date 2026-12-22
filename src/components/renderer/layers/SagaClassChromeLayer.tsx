import { treatment, useReadability } from './Readability'
import { RulesFog, wrappedRulesInk } from './RulesFog'
/**
 * Procedural Saga / Class / Saga Creature chrome:
 * parchment column, vertical chapter/level banner, roman badges, dividers.
 * Saga/Class stage copy comes from CardData.sagaReminderText + sagaStageTexts.
 * Stage bodies support inline mana braces ({W}, Classic/Legacy) like rules text.
 */
import { Fragment, memo, useCallback, useMemo, useRef, useState } from 'react'
import { Group, Image, Layer, Rect, Shape, Text } from 'react-konva'
import { shallow } from 'zustand/shallow'
import {
  getActiveLayoutCapabilitiesFromState, getLayoutContract, layoutRegionToStageRect,
} from '../../../authority/layoutRegistry'
import {
  addSagaBannerPath,
  CLASS_DEFAULT_REMINDER,
  getSagaClassAbilityColumnRect,
  getSagaClassBadgeMetrics,
  getSagaClassBannerRect,
  getSagaClassChapterBandRects,
  getSagaClassParchmentRect,
  getSagaClassReminderRect,
  romanNumeral,
} from '../../../authority/sagaClassLayoutAuthority'
import {
  defaultSagaCreatureReminderForCount,
  defaultSagaReminderForCount,
  normalizeSagaChapterCount,
  normalizeSagaStageTexts,
} from '../../../authority/sagaClassStageAuthority'
import {
  isClassLayout,
  isSagaCreatureLayout,
  isSagaLayout,
  type LayoutId,
} from '../../../authority/layoutTaxonomy'
import { SYMBOL_BASELINE_OFFSET } from '../../../authority/symbolAuthority'
import {
  resolveTypographyFontFace,
  resolveTypographyInkColor,
  typographyPtToStagePx,
  TYPO_SAGA_CHAPTER_PT_REF_PX,
  type CardFieldTypography,
} from '../../../authority/typographyAuthority'
import { useEffectiveTypographyFontKey } from '../../../hooks/useEffectiveTypographyFontKey'
import { resolveProceduralIdentity, useCardStore } from '../../../store/useCardStore'
import {
  fitRichTextItemsInBand,
  measureTextWidth as measureTextWidthFn,
  measureWrappedTextHeight,
  resolveChunks,
  type RichItem,
} from './textIconsShared'

function darkenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) * (1 - amount))))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) * (1 - amount))))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) * (1 - amount))))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function lightenHex(hex: string, amount: number): string {
  const n = hex.replace(/^#/, '')
  if (n.length !== 6) return hex
  const r = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(0, 2), 16) + (255 - parseInt(n.slice(0, 2), 16)) * amount)))
  const g = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(2, 4), 16) + (255 - parseInt(n.slice(2, 4), 16)) * amount)))
  const b = Math.max(0, Math.min(255, Math.round(parseInt(n.slice(4, 6), 16) + (255 - parseInt(n.slice(4, 6), 16)) * amount)))
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

const SAGA_CHAPTER_AUTO_INK = '#1c1612'

function SagaClassChromeLayer() {
  const readability = useReadability()
  const rulesOpacity = useCardStore((s) => s.cardData.rulesPanelTransparent ? s.cardData.rulesPanelOpacity / 100 : 1)
  const {
    currentLayout,
    activeLayout,
    sagaReminderText,
    sagaChapterCount,
    sagaStageTexts,
    sagaChapterTypography,
    cardTypeLine,
    colorIdentity,
    cardName,
    manaCost,
    autoColorEnabled,
    manualColorKey,
    manualColorHex1,
    manualColorHex2,
    manualColorHex3,
    manualColorHex4,
    manualColorHex5,
    manualColorCount,
  } = useCardStore(
    (s) => ({
      currentLayout: s.currentLayout,
      activeLayout: (s.creatorLayoutPreview ?? s.cardData.layout) as LayoutId,
      sagaReminderText: s.cardData.sagaReminderText,
      sagaChapterCount: s.cardData.sagaChapterCount,
      sagaStageTexts: s.cardData.sagaStageTexts,
      sagaChapterTypography: s.cardData.sagaChapterTypography as CardFieldTypography,
      cardTypeLine: s.cardData.typeLine,
      colorIdentity: s.cardData.colorIdentity,
      cardName: s.cardData.name,
      manaCost: s.cardData.manaCost,
      autoColorEnabled: s.autoColorEnabled,
      manualColorKey: s.manualColorKey,
      manualColorHex1: s.manualColorHex1,
      manualColorHex2: s.manualColorHex2,
      manualColorHex3: s.manualColorHex3,
      manualColorHex4: s.manualColorHex4,
      manualColorHex5: s.manualColorHex5,
      manualColorCount: s.manualColorCount,
    }),
    shallow,
  )

  const effectiveChapterFontKey = useEffectiveTypographyFontKey(
    'sagaChapterTypography',
    sagaChapterTypography.fontKey,
  )
  const chapterFace = useMemo(
    () => resolveTypographyFontFace(effectiveChapterFontKey, sagaChapterTypography.weight),
    [effectiveChapterFontKey, sagaChapterTypography.weight],
  )
  const chapterInk = resolveTypographyInkColor(sagaChapterTypography, SAGA_CHAPTER_AUTO_INK)

  const caps = getActiveLayoutCapabilitiesFromState({
    currentLayout,
    cardData: { layout: activeLayout },
  })
  const enabled = caps.supportsSagaClassChrome === true
  const classLayout = isClassLayout(activeLayout)
  const sagaLayout = isSagaLayout(activeLayout)
  const creatureLayout = isSagaCreatureLayout(activeLayout)

  const chapterSizeMax = useMemo(() => {
    const fromPt = typographyPtToStagePx(sagaChapterTypography.sizePt, TYPO_SAGA_CHAPTER_PT_REF_PX)
    // Creature parchment is shorter — keep a modest height cap vs. full Saga/Class.
    const heightCap = creatureLayout ? 44 : 54
    return Math.max(10, Math.min(heightCap, Math.round(fromPt * 2) / 2))
  }, [sagaChapterTypography.sizePt, creatureLayout])

  const identity = useMemo(
    () =>
      resolveProceduralIdentity(
        cardTypeLine,
        colorIdentity,
        cardName,
        manaCost ?? '',
        autoColorEnabled,
        manualColorKey,
        manualColorHex1,
        manualColorHex2,
        manualColorHex3,
        manualColorHex4,
        manualColorHex5,
        manualColorCount,
      ),
    [
      cardTypeLine,
      colorIdentity,
      cardName,
      manaCost,
      autoColorEnabled,
      manualColorKey,
      manualColorHex1,
      manualColorHex2,
      manualColorHex3,
      manualColorHex4,
      manualColorHex5,
      manualColorCount,
    ],
  )

  const bannerFill = identity.stroke
  const bannerStroke = useMemo(() => darkenHex(bannerFill, 0.35), [bannerFill])
  const bannerHighlight = useMemo(() => lightenHex(bannerFill, 0.25), [bannerFill])
  const badgeFill = classLayout ? lightenHex(bannerFill, 0.62) : '#e8dcc8'
  const badgeInk = classLayout ? darkenHex(bannerFill, 0.55) : '#1a1210'

  const parchment = getSagaClassParchmentRect(activeLayout)
  const banner = getSagaClassBannerRect(activeLayout)
  const reminderRect = getSagaClassReminderRect(activeLayout)
  const abilityCol = getSagaClassAbilityColumnRect(activeLayout)
  const badgeMetrics = getSagaClassBadgeMetrics(activeLayout)

  const chapterCount = normalizeSagaChapterCount(sagaChapterCount)
  const defaultReminder = classLayout
    ? CLASS_DEFAULT_REMINDER
    : creatureLayout
      ? defaultSagaCreatureReminderForCount(chapterCount)
      : defaultSagaReminderForCount(chapterCount)
  const reminderText = String(sagaReminderText ?? '').trim() || defaultReminder

  const stages = useMemo(() => {
    const normalized = normalizeSagaStageTexts(sagaStageTexts, chapterCount)
    return normalized.map((t, i) => {
      const trimmed = t.trim()
      if (trimmed) return trimmed
      return classLayout ? `Level ${i + 1} abilities.` : 'Chapter ability.'
    })
  }, [sagaStageTexts, chapterCount, classLayout])

  const bands = useMemo(
    () => getSagaClassChapterBandRects(chapterCount, activeLayout),
    [chapterCount, activeLayout],
  )
  const badgeCount = classLayout ? 0 : chapterCount
  const classBarHeight = Math.max(36, chapterSizeMax * 1.35)
  /** Reminder shares family/color; italic keeps it slightly distinct from chapter bodies. */
  const reminderFontMax = Math.max(12, Math.min(chapterSizeMax + (creatureLayout ? 0 : 4), creatureLayout ? 26 : 36))
  const stageFontMax = chapterSizeMax
  const stageFontMin = creatureLayout ? 12 : 14
  const reminderFontMin = creatureLayout ? 12 : 14
  const stageFontFamily = chapterFace.fontStack
  const stageFontStyle = chapterFace.fontStyle
  const look = treatment(readability, 'rules', layoutRegionToStageRect(getLayoutContract(activeLayout).regions.art),
    parchment, chapterInk, sagaChapterTypography.colorManual, stageFontMax, 1 - rulesOpacity)
  const stageInk = look.fill

  const measureCtxRef = useRef<CanvasRenderingContext2D | null>(null)
  const ensureMeasureCtx = useCallback(() => {
    if (!measureCtxRef.current) {
      const c = document.createElement('canvas')
      measureCtxRef.current = c.getContext('2d')
    }
    return measureCtxRef.current
  }, [])
  const measureTextWidth = useCallback(
    (text: string, fontFamily: string, fontStyle: string, fontSize: number) => {
      return measureTextWidthFn(ensureMeasureCtx(), text, fontFamily, fontStyle, fontSize)
    },
    [ensureMeasureCtx],
  )

  const manaImageCache = useRef<Map<string, HTMLImageElement>>(new Map())
  const [, setManaImageTick] = useState(0)
  const getManaImage = useCallback((key: string, dataUrl: string) => {
    const cacheKey = `${key}::${dataUrl}`
    const existing = manaImageCache.current.get(cacheKey)
    if (existing) return existing
    const img = new window.Image()
    img.onload = () => setManaImageTick((t) => t + 1)
    img.onerror = () => setManaImageTick((t) => t + 1)
    img.src = dataUrl
    manaImageCache.current.set(cacheKey, img)
    return img
  }, [])

  /** Reminder box for saga/class is already inside parchment; creature uses its own strip. */
  const reminderBox = reminderRect
  const reminderPadX = 10
  const reminderPadY = creatureLayout ? 10 : 6
  const reminderInnerH = Math.max(8, reminderBox.height - (creatureLayout ? 16 : 12))
  const reminderInnerW = Math.max(8, reminderBox.width - reminderPadX * 2)

  const reminderFontSize = useMemo(() => {
    const ctx = ensureMeasureCtx()
    let size = reminderFontMax
    const floorToHalfPx = (v: number) => Math.floor(v * 2) / 2
    while (size > reminderFontMin) {
      const lineH = Math.round(size * 1.15)
      const h = measureWrappedTextHeight(
        ctx,
        reminderText,
        reminderInnerW,
        stageFontFamily,
        'italic',
        size,
        lineH,
      )
      if (h <= reminderInnerH) break
      size -= 0.5
    }
    return floorToHalfPx(Math.max(reminderFontMin, size))
  }, [
    ensureMeasureCtx,
    reminderText,
    reminderInnerW,
    reminderInnerH,
    reminderFontMax,
    reminderFontMin,
    stageFontFamily,
  ])

  type StageBandRender = { items: RichItem[]; fontSize: number; lineHeightPx: number }
  const stageRenders = useMemo((): StageBandRender[] => {
    return bands.map((band, i) => {
      const stage = stages[i] ?? ''
      const showClassBar = classLayout && i > 0
      const cost = showClassBar ? /^(\s*(?:\{[^}]+\}\s*)+)(?:\r?\n|$)/.exec(stage) : null
      const body = cost ? stage.slice(cost[0].length).trimStart() : stage
      if (!body) return { items: [], fontSize: stageFontMax, lineHeightPx: Math.round(stageFontMax * 1.2) }
      const padX = 8
      const padY = 8
      const chunks = resolveChunks(body)
      const headerHeight = showClassBar ? classBarHeight : 0
      const render = fitRichTextItemsInBand({
        chunks,
        originX: band.x + padX,
        originY: band.y + padY + headerHeight,
        maxWidth: Math.max(8, band.width - padX * 2),
        maxHeight: Math.max(8, band.height - padY * 2 - headerHeight),
        maxFontSize: stageFontMax,
        minFontSize: stageFontMin,
        fontFamily: stageFontFamily,
        fontStyle: stageFontStyle,
        measure: measureTextWidth,
        iconBaselineOffset: SYMBOL_BASELINE_OFFSET,
      })
      if (!showClassBar) return render
      const header = fitRichTextItemsInBand({
        chunks: resolveChunks(`${cost ? cost[1].trim() + '  ' : ''}Level ${i + 1}`),
        originX: band.x + padX,
        originY: band.y + 2,
        maxWidth: Math.max(8, band.width - padX * 2),
        maxHeight: headerHeight - 2,
        maxFontSize: render.fontSize,
        minFontSize: render.fontSize,
        fontFamily: stageFontFamily,
        fontStyle: stageFontStyle,
        measure: measureTextWidth,
        iconBaselineOffset: SYMBOL_BASELINE_OFFSET,
      })
      return { ...render, items: [...header.items, ...render.items] }
    })
  }, [bands, stages, stageFontMax, stageFontMin, stageFontFamily, stageFontStyle, measureTextWidth, classLayout, classBarHeight])

  if (!enabled || (!sagaLayout && !classLayout && !creatureLayout)) return null

  return (
    <Layer listening={false}>
      {creatureLayout ? (
        <Shape
          listening={false}
          sceneFunc={(ctx) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            c.beginPath()
            c.rect(reminderRect.x, reminderRect.y, reminderRect.width, reminderRect.height)
            c.fillStyle = `rgba(244,235,224,${rulesOpacity})`
            c.fill()
            c.strokeStyle = 'rgba(80,60,40,0.28)'
            c.lineWidth = 2
            c.strokeRect(reminderRect.x + 1, reminderRect.y + 1, reminderRect.width - 2, reminderRect.height - 2)
          }}
        />
      ) : null}

      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          c.beginPath()
          c.rect(parchment.x, parchment.y, parchment.width, parchment.height)
          c.fillStyle = `rgba(244,235,224,${rulesOpacity})`
          c.fill()
          c.strokeStyle = 'rgba(80,60,40,0.22)'
          c.lineWidth = 2
          c.beginPath()
          const edgeX = classLayout ? parchment.x + 1 : parchment.x + parchment.width - 1
          c.moveTo(edgeX, parchment.y)
          c.lineTo(edgeX, parchment.y + parchment.height)
          c.stroke()
        }}
      />

      <Shape
        x={banner.x}
        y={banner.y}
        listening={false}
        sceneFunc={(ctx) => {
          const c = ctx as unknown as CanvasRenderingContext2D
          c.beginPath()
          addSagaBannerPath(c, banner.width, banner.height, {
            flatTop: creatureLayout,
            mirrorX: classLayout,
          })
          const grad = c.createLinearGradient(0, 0, banner.width, 0)
          if (classLayout) {
            grad.addColorStop(0, bannerStroke)
            grad.addColorStop(0.55, bannerFill)
            grad.addColorStop(1, bannerHighlight)
          } else {
            grad.addColorStop(0, bannerHighlight)
            grad.addColorStop(0.45, bannerFill)
            grad.addColorStop(1, bannerStroke)
          }
          c.fillStyle = grad
          c.fill()
          c.strokeStyle = bannerStroke
          c.lineWidth = 2
          c.stroke()
          c.beginPath()
          c.moveTo(banner.width * 0.5, banner.height * 0.12)
          c.lineTo(banner.width * 0.5, banner.height * 0.88)
          c.strokeStyle = 'rgba(0,0,0,0.28)'
          c.lineWidth = 2
          c.stroke()
        }}
      />

      {bands.slice(1).map((band, i) => (
        <Shape
          key={`div-${i}`}
          listening={false}
          sceneFunc={(ctx) => {
            const c = ctx as unknown as CanvasRenderingContext2D
            c.beginPath()
            c.moveTo(abilityCol.x, band.y)
            c.lineTo(abilityCol.x + abilityCol.width, band.y)
            c.strokeStyle = 'rgba(40,30,20,0.35)'
            c.lineWidth = 2
            c.stroke()
          }}
        />
      ))}

      {bands.slice(0, badgeCount).map((band, i) => {
        const bw = badgeMetrics.width
        const bh = badgeMetrics.height
        const bx = badgeMetrics.x
        const by = Math.round(band.y + (band.height - bh) / 2)
        return (
          <Shape
            key={`badge-${i}`}
            x={bx}
            y={by}
            listening={false}
            sceneFunc={(ctx) => {
              const c = ctx as unknown as CanvasRenderingContext2D
              const cx = bw / 2
              const cy = bh / 2
              const rx = bw * 0.46
              const ry = bh * 0.42
              c.beginPath()
              for (let k = 0; k < 6; k++) {
                const a = (Math.PI / 3) * k - Math.PI / 2
                const x = cx + rx * Math.cos(a)
                const y = cy + ry * Math.sin(a)
                if (k === 0) c.moveTo(x, y)
                else c.lineTo(x, y)
              }
              c.closePath()
              c.fillStyle = badgeFill
              c.fill()
              c.strokeStyle = bannerStroke
              c.lineWidth = 2
              c.stroke()
            }}
          />
        )
      })}
      {bands.slice(0, badgeCount).map((band, i) => {
        const bw = badgeMetrics.width
        const bh = badgeMetrics.height
        const bx = badgeMetrics.x
        const by = Math.round(band.y + (band.height - bh) / 2)
        return (
          <Text
            key={`badge-num-${i}`}
            listening={false}
            x={bx}
            y={by}
            width={bw}
            height={bh}
            text={romanNumeral(i + 1)}
            align="center"
            verticalAlign="middle"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontStyle="bold"
            fontSize={Math.round(bh * 0.42)}
            fill={badgeInk}
          />
        )
      })}

      {/* Reminder: clip to its tan band (creature) or parchment (saga/class). */}
      {look.backing}
      <Group
        listening={false}
        clipX={creatureLayout ? reminderBox.x : parchment.x}
        clipY={creatureLayout ? reminderBox.y : parchment.y}
        clipWidth={creatureLayout ? reminderBox.width : parchment.width}
        clipHeight={creatureLayout ? reminderBox.height : parchment.height}
      >
        <Text
          listening={false}
          x={reminderBox.x + reminderPadX}
          y={reminderBox.y + reminderPadY}
          width={reminderInnerW}
          height={reminderInnerH}
          text={reminderText}
          fontFamily={stageFontFamily}
          fontStyle="italic"
          fontSize={reminderFontSize}
          {...(look.opacity ? wrappedRulesInk(stageInk, look.opacity) : look.props)}
          wrap="word"
          verticalAlign="middle"
        />
      </Group>

      {classLayout && bands.slice(1).map((band) => (
        <Rect
          key={band.y}
          x={band.x}
          y={band.y}
          width={band.width}
          height={classBarHeight}
          fill={badgeFill}
          stroke={bannerStroke}
          strokeWidth={2}
          listening={false}
        />
      ))}

      {/* Chapter/level bodies: always clip to parchment so ink never enters banner/art. */}
      <Group
        listening={false}
        clipX={parchment.x}
        clipY={parchment.y}
        clipWidth={parchment.width}
        clipHeight={parchment.height}
      >
        {stageRenders.map((band, index) => <RulesFog key={index} items={band.items}
          ink={stageInk} size={band.fontSize} opacity={look.opacity} />)}
        {stageRenders.map((bandRender, bandIdx) =>
          bandRender.items.map((it, idx) =>
            it.kind === 'icon'
              ? (() => {
                  const img = getManaImage(it.key, it.dataUrl)
                  const useFallback = !img || (img.complete && img.naturalWidth === 0)
                  return useFallback ? (
                    <Text
                      key={`ch-${bandIdx}-fb-${idx}-${it.key}`}
                      listening={false}
                      text={it.rawToken}
                      x={it.x}
                      y={it.y}
                      width={it.size}
                      height={it.size}
                      fontFamily={stageFontFamily}
                      fontStyle={stageFontStyle}
                      fontSize={bandRender.fontSize}
                      {...look.props}
                    />
                  ) : (
                    <Fragment key={`ch-${bandIdx}-icon-${idx}-${it.key}`}>
                      <Image
                        image={img}
                        x={it.x}
                        y={it.y}
                        width={it.size}
                        height={it.size}
                        listening={false}
                      />
                    </Fragment>
                  )
                })()
              : (
                <Text
                  key={`ch-${bandIdx}-tx-${idx}`}
                  listening={false}
                  text={it.text}
                  x={it.x}
                  y={it.y}
                  width={it.width}
                  height={bandRender.lineHeightPx}
                  fontFamily={stageFontFamily}
                  fontStyle={stageFontStyle}
                  fontSize={bandRender.fontSize}
                  {...look.props}
                />
              ),
          ),
        )}
      </Group>
    </Layer>
  )
}

export default memo(SagaClassChromeLayer)
