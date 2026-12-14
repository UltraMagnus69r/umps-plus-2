import { useId, useRef, useState, type FormEvent } from 'react'
import { GENERATED_ART_OPTIONS } from '../../authority/generatedArtSizes'
import { useCardStore } from '../../store/useCardStore'

const FIELD = 'ui-focus-ring w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2 text-sm'

function isDesktopApp() {
  return typeof location !== 'undefined' && location.protocol === 'umps:'
}

async function requestArt(action: 'unlock' | 'generate', body: object) {
  const response = await fetch('/api/art/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (response.ok) return response
  const details = await response.json().catch(() => null) as { error?: string } | null
  throw new Error(details?.error ?? 'Generate Art is unavailable. Reload PipMint and try again.')
}

export default function GenerateArtPanel() {
  const id = useId()
  const acceptedPassword = useRef('')
  const pending = useRef(false)
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [orientation, setOrientation] = useState('')
  const [referenceUrl, setReferenceUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setNotice('')
    setError('')
    try {
      if (!unlocked) {
        const response = await requestArt('unlock', { password })
        const result = await response.json() as { unlocked?: boolean }
        if (result.unlocked !== true) throw new Error('Generate Art is unavailable on this build.')
        acceptedPassword.current = password
        setPassword('')
        setUnlocked(true)
        return
      }
      const artworkSize = GENERATED_ART_OPTIONS.find((option) => option.id === orientation)
      if (!artworkSize) throw new Error('Choose an artwork size.')
      const before = useCardStore.getState()
      const response = await requestArt('generate', { password: acceptedPassword.current, prompt, orientation, referenceUrl })
      const image = await response.blob()
      if (image.type !== 'image/webp' || !image.size) throw new Error('PipMint didn’t receive a usable image.')
      const current = useCardStore.getState()
      if (current.workspaceInitEpoch !== before.workspaceInitEpoch ||
          current.cardData.pairedFace?.side !== before.cardData.pairedFace?.side ||
          current.cardData.artImage !== before.cardData.artImage) {
        throw new Error('The card or artwork changed during generation. The current artwork was kept.')
      }
      await current.ingestArtUpload(new File([image], 'generated-art.webp', { type: image.type }), artworkSize)
      useCardStore.getState().commitState()
      setNotice('Generated art added to the card.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Couldn’t generate art.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function toggle() {
    if (open) {
      acceptedPassword.current = ''
      setUnlocked(false)
      setPassword('')
      setError('')
      setNotice('')
    }
    setOpen(!open)
  }

  return (
    <div className="space-y-2 pt-2">
      <button type="button" className="studio-empty-cta" disabled={busy}
        aria-expanded={open} aria-controls={id} onClick={toggle}>
        {open ? 'Close Generate Art' : 'Generate Art'}
      </button>
      {open && isDesktopApp() && (
        <p id={id} className="text-sm text-[var(--text-muted,#636366)]">
          Generate Art stays on the hosted website. This desktop app does not require that password — upload artwork here to keep working offline.
        </p>
      )}
      {open && !isDesktopApp() && (
        <form id={id} className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-3"
          aria-label="Generate Art" aria-busy={busy} onSubmit={submit}>
          {!unlocked && <label className="block space-y-1 text-sm">
            <span>Art generation password</span>
            <input className={FIELD} type="password" autoComplete="off" maxLength={256}
              required value={password} disabled={busy} onChange={(event) => setPassword(event.currentTarget.value)} />
          </label>}
          {!unlocked && <button className="studio-empty-cta" type="submit" disabled={busy || !password}>
            {busy ? 'Checking password…' : 'Unlock'}
          </button>}
          <fieldset disabled={!unlocked || busy} className="space-y-2 disabled:opacity-50">
            <label className="block space-y-1 text-sm">
              <span>Art prompt</span>
              <textarea className={FIELD} placeholder="Describe the artwork you want" maxLength={4000}
                rows={3} required value={prompt} onChange={(event) => setPrompt(event.currentTarget.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Artwork size</span>
              <select className={FIELD} required value={orientation} onChange={(event) => setOrientation(event.currentTarget.value)}>
                <option value="" disabled>Choose artwork size</option>
                {GENERATED_ART_OPTIONS.map(({ id, label, fit, width, height }) => (
                  <option key={id} value={id}>{label} · {fit} ({width} × {height})</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>Reference image URL (optional)</span>
              <input className={FIELD} type="url" placeholder="https://…" maxLength={2048}
                value={referenceUrl} onChange={(event) => setReferenceUrl(event.currentTarget.value)} />
            </label>
            <button type="submit" className="studio-empty-cta" disabled={!unlocked || busy || !prompt.trim() || !orientation}>
              {unlocked && busy ? 'Generating artwork…' : 'Generate and apply'}
            </button>
          </fieldset>
          {unlocked && busy && <p role="status" className="text-xs">Generating artwork…</p>}
          {notice && <p role="status" className="text-xs">{notice}</p>}
          {error && <p role="alert" className="text-xs">{error}</p>}
        </form>
      )}
    </div>
  )
}
