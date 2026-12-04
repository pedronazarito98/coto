import { memo, useEffect, useRef } from 'react'
import { CircleDot, GitPullRequest } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useUiLanguageRevision } from '@/i18n/use-ui-language-revision'
import { PickerGroupHeading } from '../../NativeChatPickerGroupHeading'
import { PickerListbox, PickerOptionButton, PickerStatus } from './NativeChatPickerParts'
import type { NativeChatWorkItemMenuState } from './use-native-chat-composer-work-items'
import type { NativeChatWorkItemOption } from './use-native-chat-work-item-references'

/** The `#` list: this repository's pull requests, then its issues. */
export const NativeChatWorkItemMenu = memo(function NativeChatWorkItemMenu({
  menu,
  activeIndex,
  listboxId,
  onChoose
}: {
  menu: NativeChatWorkItemMenuState
  activeIndex: number
  listboxId: string
  onChoose: (id: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  useUiLanguageRevision()
  const activeItemRef = useRef<HTMLButtonElement | null>(null)
  const { items, status } = menu
  const selectedIndex = Math.min(activeIndex, items.length - 1)
  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex, items])

  const requests = items.filter((item) => item.kind !== 'issue')
  const issues = items.filter((item) => item.kind === 'issue')
  const statusText =
    items.length > 0
      ? null
      : status === 'loading'
        ? t(
            'components.native-chat.composer.loadingWorkItems',
            'Loading pull requests and issues...'
          )
        : status === 'error'
          ? t(
              'components.native-chat.composer.workItemsLoadFailed',
              "Couldn't load pull requests and issues"
            )
          : t('components.native-chat.composer.noWorkItems', 'No matching pull requests or issues')
  const row = (item: NativeChatWorkItemOption, index: number) => (
    <PickerOptionButton
      key={item.id}
      id={`${listboxId}-option-${index}`}
      selected={index === selectedIndex}
      activeItemRef={activeItemRef}
      onChoose={() => onChoose(item.id)}
      title={item.url}
      className="items-center"
    >
      {item.kind === 'issue' ? (
        <CircleDot aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      ) : (
        <GitPullRequest aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      )}
      <span className="shrink-0 font-mono text-chat-code text-muted-foreground">
        #{item.number}
      </span>
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
      {item.linked ? (
        <span className="shrink-0 text-2xs text-muted-foreground">
          {t('components.native-chat.composer.workItemThisBranch', 'This branch')}
        </span>
      ) : null}
    </PickerOptionButton>
  )
  return (
    <PickerListbox id={listboxId}>
      {requests.length > 0 ? <PickerGroupHeading kind="pullRequests" /> : null}
      {requests.map((item, index) => row(item, index))}
      {issues.length > 0 ? <PickerGroupHeading kind="issues" /> : null}
      {issues.map((item, index) => row(item, index + requests.length))}
      {statusText ? <PickerStatus busy={status === 'loading'}>{statusText}</PickerStatus> : null}
      <div aria-live="polite" className="sr-only">
        {statusText ??
          t('components.native-chat.composer.workItemsCount', '{{count}} results', {
            count: items.length
          })}
      </div>
    </PickerListbox>
  )
})
