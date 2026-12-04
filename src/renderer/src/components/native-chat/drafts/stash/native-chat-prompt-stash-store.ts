import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import {
  durableNativeChatComposerDraftImage,
  unavailableNativeChatComposerDraftImage
} from '../native-chat-composer-draft-images'
import { findMissingNativeChatComposerDraftImages } from '../native-chat-composer-draft-image-check'
import {
  readNativeChatComposerDraft,
  updateNativeChatComposerDraft
} from '../native-chat-composer-draft-store'
import {
  nativeChatPromptStashStorage,
  parseNativeChatPromptStashEntry,
  type NativeChatPromptStashEntry
} from './native-chat-prompt-stash-storage'

/** A sanity bound; entries are never evicted, so a full stash refuses new ones. */
export const MAX_NATIVE_CHAT_PROMPT_STASH_ENTRIES = 100

const NO_ENTRIES: readonly NativeChatPromptStashEntry[] = []
let entries = NO_ENTRIES
const listeners = new Set<() => void>()

function install(next: readonly NativeChatPromptStashEntry[]): void {
  entries = [...next].sort((a, b) => b.stashedAt - a.stashedAt)
  listeners.forEach((listener) => listener())
}

export function subscribeToNativeChatPromptStash(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Newest first. */
export function readNativeChatPromptStash(): readonly NativeChatPromptStashEntry[] {
  return entries
}

/** Re-read storage so a stash written in another window shows up here too. */
export async function refreshNativeChatPromptStash(): Promise<
  readonly NativeChatPromptStashEntry[]
> {
  const stored = await nativeChatPromptStashStorage().loadAll()
  install(stored.flatMap((value) => parseNativeChatPromptStashEntry(value) ?? []))
  return entries
}

export function isNativeChatComposerDraftEmpty(scopeKey: string): boolean {
  const draft = readNativeChatComposerDraft(scopeKey)
  return draft.text.trim() === '' && draft.images.length === 0
}

export type NativeChatPromptStashResult = 'stashed' | 'empty' | 'full'

/** Saves the composer's draft as a new entry, then clears it; a refused write leaves the draft alone. */
export async function stashNativeChatComposerDraft(
  scopeKey: string
): Promise<NativeChatPromptStashResult> {
  const draft = readNativeChatComposerDraft(scopeKey)
  if (draft.text.trim() === '' && draft.images.length === 0) {
    return 'empty'
  }
  if ((await refreshNativeChatPromptStash()).length >= MAX_NATIVE_CHAT_PROMPT_STASH_ENTRIES) {
    return 'full'
  }
  const entry: NativeChatPromptStashEntry = {
    id: createNonSecureContextUuid(),
    stashedAt: Math.max(Date.now(), (entries[0]?.stashedAt ?? 0) + 1),
    draft: {
      text: draft.text,
      ...(draft.document ? { document: draft.document } : {}),
      ...(draft.pastedTextFiles ? { pastedTextFiles: draft.pastedTextFiles } : {}),
      images: draft.images.map(durableNativeChatComposerDraftImage)
    }
  }
  await nativeChatPromptStashStorage().put(entry)
  install([entry, ...entries])
  // Why compare: typing that landed while the write was in flight stays in the composer.
  if (readNativeChatComposerDraft(scopeKey) === draft) {
    updateNativeChatComposerDraft(
      scopeKey,
      { text: '', document: undefined, images: [], pastedTextFiles: {} },
      'immediate'
    )
  }
  return 'stashed'
}

/** Puts an entry back in the composer and removes it; images that are gone come back flagged, not dropped. */
export async function restoreNativeChatPromptStash(
  scopeKey: string,
  id: string
): Promise<{ unavailableImages: number } | null> {
  const entry = entries.find((candidate) => candidate.id === id)
  if (!entry) {
    return null
  }
  const missing = await findMissingNativeChatComposerDraftImages(entry.draft.images)
  const images = entry.draft.images.map((image) =>
    missing.has(image.id) ? unavailableNativeChatComposerDraftImage(image) : image
  )
  // Why: the user may have started typing while the files were checked; never overwrite that.
  if (!isNativeChatComposerDraftEmpty(scopeKey)) {
    return null
  }
  updateNativeChatComposerDraft(
    scopeKey,
    {
      text: entry.draft.text,
      document: entry.draft.document,
      pastedTextFiles: entry.draft.pastedTextFiles ?? {},
      images
    },
    'immediate'
  )
  await deleteNativeChatPromptStash(id)
  return { unavailableImages: images.filter((image) => image.unavailableName !== undefined).length }
}

export async function deleteNativeChatPromptStash(id: string): Promise<void> {
  await nativeChatPromptStashStorage().remove(id)
  install(entries.filter((entry) => entry.id !== id))
}
