import { useRef, useState } from 'react'
import { pickFile } from '../../services/desktop/pickFiles'
import { useCardStore } from '../../store/useCardStore'

export default function CrownTextureInput({
  field = 'crownBackground',
  label = 'crown',
}: { field?: 'crownBackground' | 'secondaryNameBackground'; label?: string } = {}) {
  const requestId = useRef(0)
  const [error, setError] = useState('')
  async function useFile(file?: File) {
    if (!file) return
    const current = ++requestId.current
    setError('')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Choose a PNG, JPEG, or WebP texture.')
      return
    }
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Texture canvas unavailable')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      if (current !== requestId.current) return
      const store = useCardStore.getState()
      store.setField(field, canvas.toDataURL('image/webp', 0.88))
      store.commitState()
    } catch {
      if (current === requestId.current) setError('The texture could not be opened.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  return (
    <div>
      <button
        type="button"
        className="studio-empty-cta"
        onClick={() => {
          void (async () => {
            const file = await pickFile({
              accept: 'image/png,image/jpeg,image/webp',
              title: `Upload ${label} texture`,
            })
            await useFile(file ?? undefined)
          })()
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          void useFile(event.dataTransfer.files[0])
        }}
      >
        Upload or drop {label} texture
      </button>
      {error && <p role="alert" className="text-xs">{error}</p>}
    </div>
  )
}
