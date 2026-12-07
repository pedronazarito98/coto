import { useEffect, useSyncExternalStore } from 'react'
import type {
  SessionOutputItem,
  SessionOutputPreview
} from '../../../../../shared/session-outputs/session-output-types'

type SessionOutputsState = {
  items: SessionOutputItem[] | null
  loading: boolean
  error: string | null
}

// One scan shared by both tabs; reopening the page shows the last result while it refreshes.
let state: SessionOutputsState = { items: null, loading: false, error: null }
const listeners = new Set<() => void>()

function setState(next: Partial<SessionOutputsState>): void {
  state = { ...state, ...next }
  for (const listener of listeners) {
    listener()
  }
}

export async function refreshSessionOutputs(): Promise<void> {
  if (state.loading) {
    return
  }
  setState({ loading: true, error: null })
  try {
    setState({ items: await window.api.sessionOutputs.list(), loading: false })
  } catch (error) {
    setState({ loading: false, error: error instanceof Error ? error.message : String(error) })
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSessionOutputs(): SessionOutputsState & { refresh: () => void } {
  const snapshot = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    void refreshSessionOutputs()
  }, [])
  return { ...snapshot, refresh: () => void refreshSessionOutputs() }
}

const previewCache = new Map<string, Promise<SessionOutputPreview>>()

/** Previews are cached per path for the page's lifetime; a refresh of the list clears them. */
export function loadSessionOutputPreview(path: string): Promise<SessionOutputPreview> {
  const cached = previewCache.get(path)
  if (cached) {
    return cached
  }
  const pending = window.api.sessionOutputs.preview(path)
  pending.catch(() => previewCache.delete(path))
  previewCache.set(path, pending)
  return pending
}

export function clearSessionOutputPreviews(): void {
  previewCache.clear()
}
