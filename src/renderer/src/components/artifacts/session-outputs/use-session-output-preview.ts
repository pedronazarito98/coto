import { useEffect, useState } from 'react'
import type { SessionOutputPreview } from '../../../../../shared/session-outputs/session-output-types'
import { loadSessionOutputPreview } from './use-session-outputs'

type PreviewState = { path: string; preview: SessionOutputPreview | null; failed: boolean }

export function useSessionOutputPreview(path: string | null): {
  preview: SessionOutputPreview | null
  failed: boolean
} {
  const [loaded, setLoaded] = useState<PreviewState | null>(null)
  useEffect(() => {
    if (!path) {
      return
    }
    let live = true
    loadSessionOutputPreview(path).then(
      (preview) => live && setLoaded({ path, preview, failed: false }),
      () => live && setLoaded({ path, preview: null, failed: true })
    )
    return () => {
      live = false
    }
  }, [path])
  return loaded && loaded.path === path
    ? { preview: loaded.preview, failed: loaded.failed }
    : { preview: null, failed: false }
}
