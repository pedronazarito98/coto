// Stashed prompts live beside drafts in IndexedDB, one record per entry so windows never overwrite each other.

import {
  committedTransaction,
  indexedDbConnection,
  settledRequest
} from '@/app-shell/storage/indexeddb-connection'
import {
  parseStoredNativeChatComposerDraft,
  type NativeChatComposerDraft
} from '../native-chat-composer-draft-storage'

export type NativeChatPromptStashEntry = {
  readonly id: string
  readonly stashedAt: number
  readonly draft: NativeChatComposerDraft
}

export type NativeChatPromptStashStorage = {
  loadAll(): Promise<readonly unknown[]>
  put(entry: NativeChatPromptStashEntry): Promise<void>
  remove(id: string): Promise<void>
}

/** A stored value as an entry, or null when it isn't one (a newer or damaged record). */
export function parseNativeChatPromptStashEntry(value: unknown): NativeChatPromptStashEntry | null {
  if (typeof value !== 'object' || value === null || !('id' in value) || !('stashedAt' in value)) {
    return null
  }
  const { id, stashedAt } = value
  const draft = 'draft' in value ? value.draft : null
  if (typeof id !== 'string' || typeof stashedAt !== 'number') {
    return null
  }
  const parsed = parseStoredNativeChatComposerDraft(
    typeof draft === 'object' && draft !== null ? { ...draft, savedAt: stashedAt } : null
  )
  if (!parsed || (parsed.text === '' && parsed.images.length === 0)) {
    return null
  }
  const { text, document, pastedTextFiles, images } = parsed
  return {
    id,
    stashedAt,
    draft: {
      text,
      ...(document ? { document } : {}),
      ...(pastedTextFiles && Object.keys(pastedTextFiles).length ? { pastedTextFiles } : {}),
      images
    }
  }
}

export function createMemoryNativeChatPromptStashStorage(): NativeChatPromptStashStorage & {
  readonly entries: Map<string, unknown>
} {
  const entries = new Map<string, unknown>()
  return {
    entries,
    // Why structuredClone: IndexedDB stores copies, so the test backend must not share references.
    loadAll: async () => [...entries.values()].map((entry) => structuredClone(entry)),
    put: async (entry) => {
      entries.set(entry.id, structuredClone(entry))
    },
    remove: async (id) => {
      entries.delete(id)
    }
  }
}

const DATABASE_NAME = 'orca-native-chat-prompt-stash'
const DATABASE_VERSION = 1
const ENTRIES = 'entries'

function createIndexedDbNativeChatPromptStashStorage(
  factory: IDBFactory
): NativeChatPromptStashStorage {
  const database = indexedDbConnection(factory, DATABASE_NAME, DATABASE_VERSION, (db) => {
    if (!db.objectStoreNames.contains(ENTRIES)) {
      db.createObjectStore(ENTRIES)
    }
  })
  const change = async (apply: (entries: IDBObjectStore) => void): Promise<void> => {
    const transaction = (await database()).transaction(ENTRIES, 'readwrite')
    const done = committedTransaction(transaction)
    apply(transaction.objectStore(ENTRIES))
    transaction.commit?.()
    await done
  }
  return {
    loadAll: async () =>
      settledRequest(
        (await database()).transaction(ENTRIES, 'readonly').objectStore(ENTRIES).getAll()
      ),
    put: (entry) => change((entries) => entries.put(entry, entry.id)),
    remove: (id) => change((entries) => entries.delete(id))
  }
}

let storage: NativeChatPromptStashStorage | null = null

export function nativeChatPromptStashStorage(): NativeChatPromptStashStorage {
  storage ??=
    typeof indexedDB === 'undefined'
      ? createMemoryNativeChatPromptStashStorage()
      : createIndexedDbNativeChatPromptStashStorage(indexedDB)
  return storage
}

export function setNativeChatPromptStashStorageForTests(
  next: NativeChatPromptStashStorage | null
): void {
  storage = next
}
