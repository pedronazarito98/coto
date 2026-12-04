import type { ReactNode } from 'react'
import {
  NativeChatRoomContext,
  type useNativeChatComposerMentions
} from './native-chat-composer-room'
import { NativeChatBotChatChooserContext } from './native-chat-room-context'
import {
  NativeChatWorkItemMenuContext,
  type NativeChatWorkItemMenuState
} from './composer/pickers/use-native-chat-composer-work-items'

/** What a composer's `@` list and its bot pills read: the room's members and the chat chooser. */
export function NativeChatComposerRoomProvider({
  mentions,
  children
}: {
  mentions: Pick<ReturnType<typeof useNativeChatComposerMentions>, 'roomContext' | 'chooser'> & {
    /** The open `#` list, which the composer's menus show in place of the `@` list. */
    workItemMenu?: NativeChatWorkItemMenuState | null
  }
  children: ReactNode
}): React.JSX.Element {
  return (
    <NativeChatRoomContext.Provider value={mentions.roomContext}>
      <NativeChatBotChatChooserContext.Provider value={mentions.chooser}>
        <NativeChatWorkItemMenuContext.Provider value={mentions.workItemMenu ?? null}>
          {children}
        </NativeChatWorkItemMenuContext.Provider>
      </NativeChatBotChatChooserContext.Provider>
    </NativeChatRoomContext.Provider>
  )
}
