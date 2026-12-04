import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type KeyboardEventHandler,
  type RefObject
} from 'react'
import { keybindingMatchesAction } from '../../../../../../shared/keybindings/matching'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import {
  deleteNativeChatPromptStash,
  isNativeChatComposerDraftEmpty,
  MAX_NATIVE_CHAT_PROMPT_STASH_ENTRIES,
  readNativeChatPromptStash,
  refreshNativeChatPromptStash,
  restoreNativeChatPromptStash,
  stashNativeChatComposerDraft,
  subscribeToNativeChatPromptStash
} from '../../drafts/stash/native-chat-prompt-stash-store'
import { isNativeChatEditDraft } from '../../drafts/native-chat-composer-draft-memory'
import type { NativeChatComposerInput } from '../editor/native-chat-composer-input'
import { NativeChatPromptStashMenu } from './NativeChatPromptStashMenu'
import {
  useNativeChatComposerKeyDown,
  type UseNativeChatComposerKeyDownArgs
} from '../editor/use-native-chat-composer-keydown'

function warnStashFailure(error: unknown): void {
  console.warn('[native-chat-prompt-stash] stash failed', error)
}

/** The stash chord stashes a non-empty draft, or restores into an empty one (a menu when several wait). */
export function useNativeChatPromptStash(
  draftScopeKey: string,
  setNotice: (text: string | null) => void,
  inputRef: RefObject<NativeChatComposerInput | null>,
  handleKeyDown: KeyboardEventHandler<HTMLElement>,
  isComposing: () => boolean
): {
  onKeyDown: KeyboardEventHandler<HTMLElement>
  menu: React.JSX.Element | null
} {
  // Why: a queued message's edit is not a draft of its own, so it has nothing to stash.
  const enabled = !isNativeChatEditDraft(draftScopeKey)
  const focusComposer = useCallback(() => inputRef.current?.focus(), [inputRef])
  const entries = useSyncExternalStore(subscribeToNativeChatPromptStash, readNativeChatPromptStash)
  const [menuOpen, setMenuOpen] = useState(false)
  const [openedAt, setOpenedAt] = useState(0)
  const busy = useRef(false)

  const restore = useCallback(
    async (id: string) => {
      setMenuOpen(false)
      const restored = await restoreNativeChatPromptStash(draftScopeKey, id)
      if (restored && restored.unavailableImages > 0) {
        setNotice(
          translate(
            'components.native-chat.promptStash.unavailable',
            'Some stashed attachments are no longer available. Attach them again before sending.'
          )
        )
      }
      focusComposer()
    },
    [draftScopeKey, focusComposer, setNotice]
  )

  const run = useCallback(async () => {
    if (!isNativeChatComposerDraftEmpty(draftScopeKey)) {
      const result = await stashNativeChatComposerDraft(draftScopeKey)
      if (result === 'full') {
        setNotice(
          translate(
            'components.native-chat.promptStash.full',
            'You have {{count}} stashed prompts. Delete one to stash another.',
            { count: MAX_NATIVE_CHAT_PROMPT_STASH_ENTRIES }
          )
        )
      }
      return
    }
    const stashed = await refreshNativeChatPromptStash()
    if (stashed.length === 1) {
      await restore(stashed[0].id)
    } else if (stashed.length > 1) {
      setOpenedAt(Date.now())
      setMenuOpen(true)
    }
  }, [draftScopeKey, restore, setNotice])

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (
        !enabled ||
        inputRef.current?.disabled ||
        isComposing() ||
        event.nativeEvent.isComposing ||
        event.keyCode === 229 ||
        !keybindingMatchesAction(
          'chat.stashPrompt',
          event.nativeEvent,
          getShortcutPlatform(),
          useAppStore.getState().keybindings
        )
      ) {
        handleKeyDown(event)
        return
      }
      // Why always claimed: the chord must never fall through to a file save behind the chat.
      event.preventDefault()
      event.stopPropagation()
      if (event.repeat || busy.current) {
        return
      }
      busy.current = true
      void run()
        .catch((error: unknown) => {
          warnStashFailure(error)
          setNotice(
            translate('components.native-chat.promptStash.failed', "Couldn't stash this prompt.")
          )
        })
        .finally(() => {
          busy.current = false
        })
    },
    [enabled, handleKeyDown, inputRef, isComposing, run, setNotice]
  )

  const menu =
    enabled && entries.length > 0 ? (
      <NativeChatPromptStashMenu
        open={menuOpen}
        entries={entries}
        now={openedAt}
        onOpenChange={setMenuOpen}
        onRestore={(id) => void restore(id).catch(warnStashFailure)}
        onDelete={(id) => {
          if (entries.length === 1) {
            setMenuOpen(false)
          }
          void deleteNativeChatPromptStash(id).catch(warnStashFailure)
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          focusComposer()
        }}
      />
    ) : null

  return { onKeyDown, menu }
}

type PromptStashArgs = {
  draftScopeKey: string
  setNotice: (text: string | null) => void
  inputRef: RefObject<NativeChatComposerInput | null>
}

/** The composer's key handling with the stash chord in front of it. */
export function useNativeChatComposerKeyDownWithStash({
  stash,
  ...args
}: UseNativeChatComposerKeyDownArgs & { stash: PromptStashArgs }): ReturnType<
  typeof useNativeChatPromptStash
> {
  const handleKeyDown = useNativeChatComposerKeyDown(args)
  return useNativeChatPromptStash(
    stash.draftScopeKey,
    stash.setNotice,
    stash.inputRef,
    handleKeyDown,
    args.isComposing
  )
}
