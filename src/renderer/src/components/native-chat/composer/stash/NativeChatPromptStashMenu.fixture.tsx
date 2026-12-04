import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { NativeChatPromptStashMenu } from './NativeChatPromptStashMenu'

const NOW = 1_800_000_000_000
const MINUTE = 60_000

const entries = [
  {
    id: 'a',
    stashedAt: NOW - 2 * MINUTE,
    draft: {
      text: 'Refactor [auth.ts](src/main/auth.ts) so token refresh retries once before signing the user out',
      images: []
    }
  },
  {
    id: 'b',
    stashedAt: NOW - 3 * 60 * MINUTE,
    draft: {
      text: 'Why does this screenshot show the sidebar clipped?',
      images: [{ id: 'i1', path: '/tmp/shot.png' }]
    }
  },
  {
    id: 'c',
    stashedAt: NOW - 4 * 24 * 60 * MINUTE,
    draft: {
      text: '',
      images: [
        { id: 'i2', path: '/tmp/a.png' },
        { id: 'i3', path: '', unavailableName: 'b.png' }
      ]
    }
  }
]

export const several = defineFixture({
  width: 520,
  render: () => (
    <div className="native-chat-appearance h-[220px] p-4 pt-[200px]">
      <NativeChatPromptStashMenu
        open
        entries={entries}
        now={NOW}
        onOpenChange={() => {}}
        onRestore={() => {}}
        onDelete={() => {}}
      />
      <div className="h-16 rounded-lg border bg-card" />
    </div>
  )
})
