import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { CORE_FONT_SPECS, ensureCreativeFontsLoaded } from '../../data/fonts'
import { generateHighResExport } from '../../services/exportService'
import type { PairedFaceRenderInput } from '../../services/pairedFaceExportService'
import { useCardStore } from '../../store/useCardStore'
import { loadSharedImage } from '../../utils/sharedImageLoadCache'
import { loadExpansionSymbol, setSymbolFillFromRarity } from '../../utils/setSymbolSvg'
import { isCustomAssetValue } from '../../services/customAssets/customAssetAuthority'
import { resolveCustomAssetSrc } from '../../store/useCustomAssetsStore'
import KonvaStage from './KonvaStage'

export function installPairedFaceRenderer(host: HTMLElement) {
  const root = createRoot(host)
  let generation = 0
  const renderFace = async ({ design, includeBleed, color }: PairedFaceRenderInput) => {
    const card = design.cardData
    await Promise.all([
      Promise.allSettled(CORE_FONT_SPECS.map((spec) => document.fonts.load(spec))),
      ensureCreativeFontsLoaded([
        card.nameTypography.fontKey, card.typeTypography.fontKey, card.rulesTypography.fontKey,
        card.flavorTypography.fontKey, card.secondaryNameTypography.fontKey,
      ]),
      card.artImage ? loadSharedImage(card.artImage) : undefined,
      card.setIconImage
        ? loadSharedImage(
            (isCustomAssetValue(card.setIconImage)
              ? resolveCustomAssetSrc(card.setIconImage)
              : card.setIconImage) || card.setIconImage,
          )
        : loadExpansionSymbol(card.set, setSymbolFillFromRarity(card.rarity)),
    ])
    flushSync(() => {
      useCardStore.getState().hydrateFromDesign(design)
      useCardStore.setState({ ...color, fontsLoaded: true })
      root.render(
        <div style={{ width: 480, height: 620 }}>
          <KonvaStage key={++generation} previewSurfaceChrome={false} />
        </div>,
      )
    })
    await new Promise<void>((resolve) => window.setTimeout(resolve, 240))
    const exporter = useCardStore.getState().stageExporter
    if (!exporter) throw new Error('The card face could not be rendered.')
    return generateHighResExport(exporter, { includeBleed })
  }

  Object.assign(window, { pipmintRenderFace: renderFace })
}
