import { Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { CircleDot, GitPullRequest } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { NativeChatPromptPill } from './NativeChatPromptPill'
import { WORK_ITEM_REFERENCE_NODE } from './native-chat-prompt-document-text'
import { splitWorkItemReferences } from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'

/** The pill for one `[PR #12: Title](url)` token. */
export function NativeChatWorkItemReferenceChip({
  token,
  selected
}: {
  token: string
  selected: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const reference = splitWorkItemReferences(token).find((part) => typeof part !== 'string')
  const number = reference ? `#${reference.number}` : token
  const label = reference?.title ? `${number} ${reference.title}` : number
  const issue = reference?.kind === 'issue'
  return (
    <NativeChatPromptPill
      icon={issue ? CircleDot : GitPullRequest}
      label={label}
      spokenLabel={
        issue
          ? t('components.native-chat.composer.issuePillLabel', 'Issue: {{name}}', {
              name: label
            })
          : t('components.native-chat.composer.pullRequestPillLabel', 'Pull request: {{name}}', {
              name: label
            })
      }
      selected={selected}
      title={reference?.url}
      data-native-chat-work-item-reference={reference?.url}
    />
  )
}

function WorkItemReferencePill({ node, selected }: NodeViewProps): React.JSX.Element {
  return (
    <NodeViewWrapper as="span" className="inline" contentEditable={false}>
      <NativeChatWorkItemReferenceChip token={String(node.attrs.token)} selected={selected} />
    </NodeViewWrapper>
  )
}

/** A PR or issue picked under `#`. `token` is the markdown link the agent reads. */
export const NativeChatWorkItemReference = Node.create({
  name: WORK_ITEM_REFERENCE_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addNodeView: () => ReactNodeViewRenderer(WorkItemReferencePill),
  addAttributes: () => ({ token: { default: '' } }),
  renderText: ({ node }) => node.attrs.token,
  renderHTML: ({ node }) => [
    'span',
    { 'data-native-chat-work-item-reference': '' },
    node.attrs.token
  ]
})
