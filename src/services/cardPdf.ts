import { jsPDF } from 'jspdf'
import { DIMENSIONS, DPI } from '../domain/geometry/constants'

/** One physical card per page. Reuse the final PNGs so rotation, crop and artwork stay identical. */
export async function createCardPdf(front: Blob, reverse: Blob | undefined, includeBleed: boolean) {
  const pixels = includeBleed ? DIMENSIONS.fullBleed : DIMENSIONS.trim
  const width = pixels.width * 72 / DPI
  const height = pixels.height * 72 / DPI
  const pdf = new jsPDF({ unit: 'pt', format: [width, height], orientation: 'portrait' })
  pdf.setProperties({ creator: 'PipMint' })
  pdf.viewerPreferences({ PrintScaling: 'None' })
  for (const [index, face] of [front, reverse].entries()) {
    if (!face) continue
    if (index) pdf.addPage([width, height], 'portrait')
    const image = new Uint8Array(await face.arrayBuffer())
    pdf.addImage(image, 'PNG', 0, 0, width, height, 'face-' + index, 'FAST')
  }
  return pdf.output('blob')
}
