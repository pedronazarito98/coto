import { useState } from 'react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import type {
  DashboardCard,
  DashboardWorkspace
} from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { buildAgentMapModel, defaultAgentMapSelection } from './agent-map-model'
import { AgentMapCanvas } from './AgentMapCanvas'
import { AgentMapDetail } from './AgentMapDetail'

// Clearly invented project: the map's shape only, no product data.
const NOW = Date.now()
const REPO = 'repo-example'

function workspace(id: string, parent?: string): DashboardWorkspace {
  return {
    repoId: REPO,
    worktreeId: id,
    repoName: 'example',
    worktreeName: id,
    ...(parent ? { parentWorktreeId: parent } : {}),
    hostKind: 'local',
    executionHostId: 'local',
    workspaceKind: 'worktree'
  }
}

function card(
  paneKey: string,
  worktreeId: string,
  task: string,
  partial: Partial<DashboardCard>
): DashboardCard {
  return {
    paneKey,
    ptyId: `pty-${paneKey}`,
    agentType: 'claude',
    bucket: 'working',
    dotState: 'working',
    task,
    repoId: REPO,
    worktreeId,
    tabId: `tab-${paneKey}`,
    leafId: null,
    repoName: 'example',
    worktreeName: worktreeId,
    startedAt: NOW - 18 * 60_000,
    finishedAt: null,
    stateChangedAt: NOW - 60_000,
    unseen: false,
    ...partial
  }
}

const WORKSPACES = [
  workspace('main'),
  workspace('feature-a', 'main'),
  workspace('feature-a-child', 'feature-a'),
  workspace('feature-a-api', 'feature-a'),
  workspace('fix-b', 'main')
]

const CARDS: DashboardCard[] = [
  card('lead', 'feature-a', 'Coordinator', {
    bucket: 'attention',
    dotState: 'waiting',
    askSummary: 'Merge the child branch now?'
  }),
  card('review', 'feature-a', 'Review pass', {
    bucket: 'done',
    dotState: 'done',
    unseen: true,
    parentPaneKey: 'lead'
  }),
  card('child', 'feature-a-child', 'Example screen', {
    parentPaneKey: 'lead',
    lastAgentMessage: 'Laying out the canvas and the detail panel.',
    subagents: [
      { id: 's1', name: 'Explore', dotState: 'working' },
      { id: 's2', name: 'Plan', dotState: 'working' },
      { id: 's3', name: 'general-purpose', dotState: 'done' }
    ]
  }),
  card('api', 'feature-a-api', 'Status API', {
    agentType: 'codex',
    bucket: 'attention',
    dotState: 'blocked',
    parentPaneKey: 'lead'
  }),
  card('fix', 'fix-b', 'Fix login', {
    subagents: [{ id: 's4', name: 'Tests', dotState: 'working' }],
    review: { number: 41, state: 'open' }
  })
]

const FACTS = new Map([
  ['main', { branch: 'refs/heads/main', isMainWorktree: true }],
  ['feature-a', { branch: 'refs/heads/feat/example', isMainWorktree: false }],
  ['feature-a-child', { branch: 'refs/heads/feat/example-map', isMainWorktree: false }],
  ['feature-a-api', { branch: 'refs/heads/feat/example-api', isMainWorktree: false }],
  ['fix-b', { branch: 'refs/heads/fix/example-login', isMainWorktree: false }]
])

function MapFrame(): React.JSX.Element {
  const model = buildAgentMapModel({
    repoId: REPO,
    cards: CARDS,
    workspaces: WORKSPACES,
    worktreeFacts: FACTS
  })
  const [selectedKey, setSelectedKey] = useState('child')
  const selected = CARDS.find((c) => c.paneKey === selectedKey) ?? defaultAgentMapSelection(CARDS)
  const area = selected ? (model.areasById.get(selected.worktreeId) ?? null) : null
  const parentArea = area?.parentWorktreeId
    ? (model.areasById.get(area.parentWorktreeId) ?? null)
    : null
  return (
    <div className="flex h-[760px] bg-background text-foreground">
      <div className="scrollbar-sleek min-w-0 flex-1 overflow-auto p-2">
        <AgentMapCanvas
          model={model}
          selection={{
            selectedPaneKey: selected?.paneKey ?? null,
            onSelect: (c) => setSelectedKey(c.paneKey),
            onOpen: () => {}
          }}
          onCreateWorktree={() => {}}
        />
      </div>
      <aside className="scrollbar-sleek flex w-75 shrink-0 flex-col gap-3 overflow-y-auto border-l border-border p-4">
        <AgentMapDetail
          card={selected}
          area={area}
          parentArea={parentArea}
          parent={CARDS.find((c) => c.paneKey === selected?.parentPaneKey) ?? null}
          onOpen={() => {}}
          onSideBySide={() => {}}
        />
      </aside>
    </div>
  )
}

export const nested = defineFixture({
  width: 1240,
  render: () => <MapFrame />
})
