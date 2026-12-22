import { Unzip, UnzipInflate } from 'fflate'

const imageTypes: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
}
const limit = 128 * 1024 * 1024

// Stream in bounded chunks. Never write archive paths or trust declared sizes.
function readArchive(bytes: Uint8Array): File[] {
  const images: File[] = []
  let total = 0
  let pending = 0
  const zip = new Unzip(entry => {
    const path = entry.name.split(/[\\/]/)
    const name = path.pop() ?? ''
    const ext = name.split('.').pop()?.toLowerCase() ?? ''
    if (!name.includes('.') || name.startsWith('.') || path.includes('__MACOSX') ||
        !Object.hasOwn(imageTypes, ext)) return
    if (images.length >= 500) throw new Error('Choose a ZIP with at most 500 images.')
    pending++
    const parts: BlobPart[] = []
    entry.ondata = (error, data, final) => {
      if (error) throw error
      total += data.length
      if (total > limit) throw new Error('Extracted images exceed 128 MB. Split the ZIP.')
      parts.push(new Uint8Array(data))
      if (final) {
        images.push(new File(parts, name, { type: imageTypes[ext] }))
        pending--
      }
    }
    entry.start()
  })
  zip.register(UnzipInflate)
  for (let i = 0; i < bytes.length; i += 8192) {
    zip.push(bytes.subarray(i, i + 8192), i + 8192 >= bytes.length)
  }
  if (pending) throw new Error('Incomplete ZIP file.')
  if (!images.length) throw new Error('No supported images found in this ZIP.')
  return images
}

export async function importImages(file: File, save: (image: File) => Promise<unknown>) {
  const archive = /\.zip$/i.test(file.name)
  if (archive && file.size > limit) throw new Error('Choose a ZIP under 128 MB.')
  const files = archive ? readArchive(new Uint8Array(await file.arrayBuffer())) : [file]
  let saved = 0
  const failed: string[] = []
  for (const image of files) {
    const url = URL.createObjectURL(image)
    try {
      const preview = new Image()
      preview.src = url
      await preview.decode()
      if (!await save(image)) throw new Error('Save failed')
      saved++
    } catch {
      failed.push(image.name)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  return { saved, failed }
}
