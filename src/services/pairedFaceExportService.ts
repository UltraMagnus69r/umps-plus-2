import { isCombinedSpell, PAIRED_FACE_RENDER_PARAM } from '../authority/pairedFaceRenderAuthority'
import type { CardStoreState, DesignSnapshot } from '../store/useCardStore'

export type PairedFaceRenderInput = {
  design: DesignSnapshot
  includeBleed: boolean
  color: Pick<CardStoreState,
    'autoColorEnabled' | 'manualColorKey' | 'manualColorHex1' | 'manualColorHex2' | 'manualColorHex3' |
    'manualColorHex4' | 'manualColorHex5' | 'manualColorCount' | 'manualUseTwoColors' | 'colorBlendDirection'>
}

type FaceRenderWindow = Window & {
  pipmintRenderFace?: (input: PairedFaceRenderInput) => Promise<Blob>
}

export async function exportPairedFaces(state: CardStoreState): Promise<{ front: Blob; reverse?: Blob } | null> {
  const snapshot = state.getDesignSnapshot()
  const { pairedFace, ...current } = snapshot.cardData
  if (!pairedFace) return null

  const other = { ...pairedFace.other }
  const front = pairedFace.side === 'front' ? current : other
  const reverse = pairedFace.side === 'front' ? other : current
  if (isCombinedSpell(pairedFace.kind)) {
    const { renderCombinedSpell } = await import('./combinedSpellRenderer')
    return { front: await renderCombinedSpell(front, reverse, pairedFace.kind, state.exportPngIncludeBleed) }
  }
  const color = {
    autoColorEnabled: state.autoColorEnabled,
    manualColorKey: state.manualColorKey,
    manualColorHex1: state.manualColorHex1,
    manualColorHex2: state.manualColorHex2,
    manualColorHex3: state.manualColorHex3,
    manualColorHex4: state.manualColorHex4,
    manualColorHex5: state.manualColorHex5,
    manualColorCount: state.manualColorCount,
    manualUseTwoColors: state.manualUseTwoColors,
    colorBlendDirection: state.colorBlendDirection,
  }
  const frame = document.createElement('iframe')
  frame.title = 'Card faces for print'
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;left:-2000px;top:0;width:500px;height:650px;border:0;pointer-events:none'
  const frameUrl = new URL(window.location.href)
  frameUrl.search = ''
  frameUrl.hash = ''
  frameUrl.searchParams.set(PAIRED_FACE_RENDER_PARAM, '1')
  frame.src = frameUrl.href
  document.body.append(frame)

  let timeout: number | undefined
  try {
    const render = async () => {
      let target = frame.contentWindow as FaceRenderWindow | null
      while (frame.isConnected && !target?.pipmintRenderFace) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 40))
        target = frame.contentWindow as FaceRenderWindow | null
      }
      if (!target?.pipmintRenderFace) throw new Error('The card face renderer did not start.')
      const renderFace = target.pipmintRenderFace
      const input = {
        includeBleed: state.exportPngIncludeBleed,
        color,
      }
      const frontBlob = await renderFace({
        ...input,
        design: { ...snapshot, cardData: { ...front, transformStyle: current.transformStyle, pairedFace: { kind: pairedFace.kind, side: 'front', other: reverse } } },
      })
      const reverseBlob = await renderFace({
        ...input,
        design: { ...snapshot, cardData: { ...reverse, transformStyle: current.transformStyle, pairedFace: { kind: pairedFace.kind, side: 'reverse', other: front } } },
      })
      // Own both blobs in the parent window. Reads on a detached iframe's Blob can stall.
      return {
        front: new Blob([frontBlob], { type: frontBlob.type }),
        reverse: new Blob([reverseBlob], { type: reverseBlob.type }),
      }
    }
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = window.setTimeout(() => reject(new Error('Timed out rendering both card faces.')), 30_000)
    })
    return await Promise.race([render(), deadline])
  } finally {
    window.clearTimeout(timeout)
    frame.remove()
  }
}
