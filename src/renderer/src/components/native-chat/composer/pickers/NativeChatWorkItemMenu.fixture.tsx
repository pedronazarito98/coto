import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { nativeChatAppearanceStyle } from '../../appearance/native-chat-appearance-style'
import {
  filterWorkItemReferences,
  workItemReferenceToken
} from '../../../../../../shared/native-chat/input/composer/native-chat-work-item-reference'
import { NativeChatWorkItemReferenceChip } from '../editor/NativeChatWorkItemReferencePill'
import { NativeChatWorkItemMenu } from './NativeChatWorkItemMenu'
import type { NativeChatWorkItemMenuState } from './use-native-chat-composer-work-items'
import type { NativeChatWorkItemOption } from './use-native-chat-work-item-references'

const REPO = 'https://github.com/example/garden'
const item = (
  kind: 'pr' | 'issue',
  number: number,
  title: string,
  linked = false
): NativeChatWorkItemOption => ({
  kind,
  number,
  title,
  url: `${REPO}/${kind === 'pr' ? 'pull' : 'issues'}/${number}`,
  id: `${kind}:${number}`,
  linked
})
// The branch's PR leads, as the real list orders it; the rest is the open list by recency.
const ITEMS = [
  item('pr', 214, 'Add watering schedule to the planner sidebar', true),
  item('pr', 209, 'Fix route tiles flickering when zooming the map'),
  item('pr', 198, 'Translate the sample catalog into Portuguese'),
  item('issue', 212, 'Planner crashes when a bed has no plants'),
  item('issue', 187, 'Allow exporting a garden plan as PDF')
]

function Menu({
  query,
  status = 'ready',
  width
}: {
  query: string
  status?: NativeChatWorkItemMenuState['status']
  width?: number
}): React.JSX.Element {
  const items = status === 'ready' ? filterWorkItemReferences(ITEMS, query) : []
  const chosen = workItemReferenceToken(ITEMS[0]) ?? ''
  return (
    <div
      className="native-chat-appearance bg-background px-4 pb-4"
      style={{ ...nativeChatAppearanceStyle({ nativeChatAppearance: {} }), paddingTop: 300, width }}
    >
      <div className="relative">
        <NativeChatWorkItemMenu
          menu={{ status, items, triggerKey: '#:0' }}
          activeIndex={0}
          listboxId="work-items"
          onChoose={() => {}}
        />
        <div className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground">
          review <NativeChatWorkItemReferenceChip token={chosen} selected={false} /> and #{query}
        </div>
      </div>
    </div>
  )
}

export const bareHash = defineFixture({ width: 560, render: () => <Menu query="" /> })
export const byNumber = defineFixture({ width: 560, render: () => <Menu query="2" /> })
export const byTitle = defineFixture({ width: 560, render: () => <Menu query="planner" /> })
export const narrow320 = defineFixture({ width: 320, render: () => <Menu query="" /> })
export const loading = defineFixture({
  width: 560,
  render: () => <Menu query="" status="loading" />
})
export const noMatch = defineFixture({ width: 560, render: () => <Menu query="zzz" /> })
