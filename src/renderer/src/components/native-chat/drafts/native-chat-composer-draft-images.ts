// Which draft images can outlive this run, and how one that can't is shown.

import { basename } from '@/lib/path'
import { isNativeChatKeptPastePath } from '../paste/native-chat-image-paste'
import { isNativeChatPastedImagePath } from '../../../../../shared/native-chat/attachments/native-chat-image-label'
import { isAgentSessionAttachmentStorePath } from '../../../../../shared/agent-session/agent-session-attachments'
import type { NativeChatComposerDraftImage } from './native-chat-composer-draft-storage'

/** An image the draft names but can no longer send, so the user can attach it again. */
export function unavailableNativeChatComposerDraftImage(
  image: NativeChatComposerDraftImage
): NativeChatComposerDraftImage {
  return image.unavailableName === undefined
    ? { id: image.id, path: '', unavailableName: basename(image.path) }
    : image
}

/** A local paste in Orca's paste folder: it outlives the run, so a restore can show and send it. */
export function isKeptLocalPaste(image: NativeChatComposerDraftImage): boolean {
  return !image.connectionId && isNativeChatKeptPastePath(image.path)
}

/** A paste that will not outlive this run becomes its unavailable name; durable images stay. */
export function durableNativeChatComposerDraftImage(
  image: NativeChatComposerDraftImage
): NativeChatComposerDraftImage {
  return isNativeChatPastedImagePath(image.path) &&
    !isKeptLocalPaste(image) &&
    !isAgentSessionAttachmentStorePath(image.path)
    ? unavailableNativeChatComposerDraftImage(image)
    : image
}
