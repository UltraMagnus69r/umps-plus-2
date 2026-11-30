import { useCallback, useSyncExternalStore } from 'react'

/**
 * Studio canvas preview preference: show full bleed vs clip to trim.
 * Independent of card data, undo, PNG export bleed, and print-sheet marks.
 * Default ON so the working preview opens with bleed visible.
 */
export const STUDIO_PREVIEW_SHOW_BLEED_KEY = 'umps-studio-preview-show-bleed'

const DEFAULT_SHOW_BLEED = true

let currentValue = readStoredStudioPreviewShowBleed()
const listeners = new Set<() => void>()

function readStoredStudioPreviewShowBleed(): boolean {
  try {
    if (typeof window === 'undefined') return DEFAULT_SHOW_BLEED
    const raw = window.localStorage.getItem(STUDIO_PREVIEW_SHOW_BLEED_KEY)
    if (raw === '0' || raw === 'false') return false
    if (raw === '1' || raw === 'true') return true
  } catch {
    /* private mode / SSR */
  }
  return DEFAULT_SHOW_BLEED
}

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): boolean {
  return currentValue
}

function getServerSnapshot(): boolean {
  return DEFAULT_SHOW_BLEED
}

export function setStudioPreviewShowBleed(next: boolean): void {
  if (currentValue === next) return
  currentValue = next
  try {
    window.localStorage.setItem(STUDIO_PREVIEW_SHOW_BLEED_KEY, next ? '1' : '0')
  } catch {
    /* private mode */
  }
  emit()
}

export function useStudioPreviewShowBleed(): [boolean, (next: boolean | ((cur: boolean) => boolean)) => void] {
  const showBleed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const setShowBleed = useCallback((next: boolean | ((cur: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(currentValue) : next
    setStudioPreviewShowBleed(resolved)
  }, [])

  return [showBleed, setShowBleed]
}
