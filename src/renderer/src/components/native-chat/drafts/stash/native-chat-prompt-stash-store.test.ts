// A stashed prompt comes back exactly as it was put away, from storage, with gone files flagged not dropped.
import { afterEach, expect, it, vi } from 'vitest'
import type { JSONContent } from '@tiptap/react'
import {
  readNativeChatComposerDraft,
  updateNativeChatComposerDraft
} from '../native-chat-composer-draft-store'
import {
  createMemoryNativeChatPromptStashStorage,
  setNativeChatPromptStashStorageForTests
} from './native-chat-prompt-stash-storage'
import {
  readNativeChatPromptStash,
  refreshNativeChatPromptStash,
  restoreNativeChatPromptStash,
  stashNativeChatComposerDraft
} from './native-chat-prompt-stash-store'

afterEach(() => {
  setNativeChatPromptStashStorageForTests(null)
  vi.unstubAllGlobals()
})

it('round-trips text, chips and attachments through storage and flags a remote upload that is gone', async () => {
  const storage = createMemoryNativeChatPromptStashStorage()
  setNativeChatPromptStashStorageForTests(storage)
  vi.stubGlobal('window', {
    api: {
      fs: {
        pathExists: async ({ connectionId }: { connectionId?: string }) => !connectionId
      }
    }
  })
  const scope = 'stash-test-scope'
  const text = 'Fix [a.ts](src/a.ts) please'
  const document: JSONContent = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Fix ' },
          { type: 'fileReference', attrs: { path: 'src/a.ts' } },
          { type: 'text', text: ' please' }
        ]
      }
    ]
  }
  const images = [
    { id: 'local', path: '/Users/me/shot.png' },
    { id: 'remote', path: '/home/me/uploads/diagram.png', connectionId: 'ssh-1' }
  ]
  updateNativeChatComposerDraft(scope, { text, document, images }, 'immediate')

  expect(await stashNativeChatComposerDraft(scope)).toBe('stashed')
  expect(readNativeChatComposerDraft(scope)).toMatchObject({ text: '', images: [] })
  expect(storage.entries.size).toBe(1)

  // As after a restart: the entry is read back from storage, not from memory.
  const [entry] = await refreshNativeChatPromptStash()
  expect(await restoreNativeChatPromptStash(scope, entry.id)).toEqual({ unavailableImages: 1 })

  const restored = readNativeChatComposerDraft(scope)
  expect(restored.text).toBe(text)
  expect(restored.document).toEqual(document)
  expect(restored.images).toEqual([
    { id: 'local', path: '/Users/me/shot.png' },
    { id: 'remote', path: '', unavailableName: 'diagram.png' }
  ])
  expect(storage.entries.size).toBe(0)
  expect(readNativeChatPromptStash()).toEqual([])
})
