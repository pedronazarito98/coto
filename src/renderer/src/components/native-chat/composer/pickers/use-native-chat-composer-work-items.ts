import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type SetStateAction
} from 'react'
import type { ComposerAutocomplete } from '../../../../../../shared/native-chat/input/composer/native-chat-composer-autocomplete'
import {
  matchWorkItemTrigger,
  workItemReferenceToken
} from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'
import type { NativeChatMentionFiles } from './use-native-chat-mention-files'
import { useNativeChatComposerMentions } from '../../native-chat-composer-room'
import type { NativeChatComposerRoom } from '../native-chat-composer-types'
import {
  useNativeChatWorkItemReferences,
  type NativeChatWorkItemReferences
} from './use-native-chat-work-item-references'

/** The open `#` list, read by the composer's menus to show it in place of the `@` list. */
export type NativeChatWorkItemMenuState = NativeChatWorkItemReferences & { triggerKey: string }

export const NativeChatWorkItemMenuContext = createContext<NativeChatWorkItemMenuState | null>(null)

type ComposerMentions = {
  autocomplete: ComposerAutocomplete
  listed: NativeChatMentionFiles
  mentionFiles: NativeChatMentionFiles
  activeIndex: number | null
  chooseMention: (value: string) => void
  handleKey: (event: KeyboardEvent<HTMLElement>, activeSuggestion: number) => boolean
}

const TRIGGER_PREFIX = '#:'

/** `#` lists the workspace repository's PRs and issues in the `@` list's shape, so the composer's
 *  keys pick from it; a pick goes in as a pill whose text is the item's markdown link. */
export function useNativeChatComposerWorkItems<M extends ComposerMentions>(
  mentions: M,
  args: {
    draft: string
    caret: number
    disabled: boolean
    terminalTabId: string
    structuredWorktreeId: string | undefined
    completeMention: (path: string, token?: string, from?: number) => void
    dismiss: (triggerKey: string) => void
    setActiveSuggestion: Dispatch<SetStateAction<number>>
  }
): M & { dismiss: (triggerKey: string) => void; workItemMenu: NativeChatWorkItemMenuState | null } {
  const { draft, caret, disabled, completeMention, dismiss, setActiveSuggestion } = args
  const trigger =
    !disabled && mentions.autocomplete.mode === 'none'
      ? matchWorkItemTrigger(draft.slice(0, caret))
      : null
  const triggerKey = trigger ? `${TRIGGER_PREFIX}${trigger.start}` : null
  const [dismissed, setDismissed] = useState<string | null>(null)
  // Escape closes this `#` only; once it closes, a `#` typed anywhere opens again.
  if (dismissed !== null && dismissed !== triggerKey) {
    setDismissed(null)
  }
  const active = trigger !== null && triggerKey !== dismissed
  const references = useNativeChatWorkItemReferences({
    query: active ? trigger.query : null,
    terminalTabId: args.terminalTabId,
    structuredWorktreeId: args.structuredWorktreeId
  })
  const open = active && references.status !== 'unavailable'
  const query = open ? trigger.query : null
  useEffect(() => {
    if (query !== null) {
      setActiveSuggestion(0)
    }
  }, [query, triggerKey, setActiveSuggestion])

  const dismissAny = useCallback(
    (key: string) => (key.startsWith(TRIGGER_PREFIX) ? setDismissed(key) : dismiss(key)),
    [dismiss]
  )
  const start = trigger?.start ?? null
  const { items } = references
  const chooseWorkItem = useCallback(
    (id: string) => {
      const item = items.find((entry) => entry.id === id)
      const token = item ? workItemReferenceToken(item) : null
      if (token && start !== null) {
        completeMention('', token, start)
      }
    },
    [completeMention, items, start]
  )
  const listed = useMemo<NativeChatMentionFiles>(
    () => ({
      files: items.map((item) => item.id),
      loading: references.status === 'loading',
      failed: references.status === 'error'
    }),
    [items, references.status]
  )
  const workItemMenu = useMemo(
    () => (open && triggerKey ? { ...references, triggerKey } : null),
    [open, references, triggerKey]
  )

  return useMemo(() => {
    if (!workItemMenu || query === null) {
      return { ...mentions, dismiss: dismissAny, workItemMenu: null }
    }
    return {
      ...mentions,
      autocomplete: { mode: 'mention', query, triggerKey: workItemMenu.triggerKey },
      listed,
      mentionFiles: listed,
      activeIndex: null,
      chooseMention: chooseWorkItem,
      handleKey: () => false,
      dismiss: dismissAny,
      workItemMenu
    }
  }, [chooseWorkItem, dismissAny, listed, mentions, query, workItemMenu])
}

/** The composer's `@` list, with `#` work items taking its place while a `#` token is open. */
export function useNativeChatComposerPaneMentions(
  room: NativeChatComposerRoom | undefined,
  draft: string,
  picker: Parameters<typeof useNativeChatComposerMentions>[2] & {
    dismiss: (triggerKey: string) => void
  },
  options: Parameters<typeof useNativeChatComposerMentions>[3] & {
    caret: number
    disabled: boolean
    setActiveSuggestion: Dispatch<SetStateAction<number>>
  }
) {
  const { caret, disabled, setActiveSuggestion, ...mentionOptions } = options
  return useNativeChatComposerWorkItems(
    useNativeChatComposerMentions(room, draft, picker, { ...mentionOptions, caret }),
    {
      draft,
      caret,
      disabled,
      terminalTabId: options.terminalTabId,
      structuredWorktreeId: options.structuredWorktreeId,
      completeMention: picker.completeMention,
      dismiss: picker.dismiss,
      setActiveSuggestion
    }
  )
}
