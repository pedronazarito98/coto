import { useEffect, useMemo, useState } from 'react'
import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { isFolderRepo, isGitRepoKind } from '../../../../shared/repository/repo-kind'
import { RailPage } from '@/components/rail-page/RailPage'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { openHeaderCreateComposer } from '@/components/sidebar/worktree-list/rows/header-create-workspace-target'
import { useLiveDashboardSnapshot } from '../dashboard/snapshot/useLiveDashboardSnapshot'
import { revealDashboardAgent } from '../dashboard/navigation/reveal-dashboard-agent'
import { openWorkspaceSideBySide } from '@/lib/workspace/side-by-side/side-by-side-actions'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { homeSessionState } from '../home/home-session-state'
import {
  buildAgentMapModel,
  defaultAgentMapSelection,
  sortByUrgency,
  type AgentMapWorktreeFacts
} from './agent-map-model'
import { AgentMapHeader, AgentMapLegend } from './AgentMapHeader'
import { AgentMapCanvas } from './AgentMapCanvas'
import { AgentMapDetail } from './AgentMapDetail'

function openSession(card: DashboardCard): void {
  revealDashboardAgent(card)
  leaveMap()
}

function leaveMap(): void {
  const state = useAppStore.getState()
  if (state.activeView === 'agent-map') {
    state.setActiveView('terminal')
  }
}

/** The two busiest workspaces, each in its own column of the main area. */
function openPairSideBySide([first, second]: readonly [string, string]): void {
  if (activateAndRevealWorkspace(first) !== false) {
    openWorkspaceSideBySide(second)
  }
  leaveMap()
}

function openBesideActive(card: DashboardCard): void {
  openWorkspaceSideBySide(card.worktreeId)
  leaveMap()
}

function useCloseOnEscape(close: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (target instanceof HTMLElement && target.closest('[role="dialog"],[role="menu"]'))
      ) {
        return
      }
      event.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close])
}

export default function AgentMapPage(): React.JSX.Element {
  const t = useTranslate()
  const snapshot = useLiveDashboardSnapshot()
  const closePage = useAppStore((s) => s.closeAgentMapPage)
  const openAgentMapPage = useAppStore((s) => s.openAgentMapPage)
  const pinnedProjectId = useAppStore((s) => s.agentMapRepoId)
  const activeWorktreeId = useAppStore((s) => s.activeWorktreeId)
  const repos = useAppStore((s) => s.repos)
  const worktreesByRepo = useAppStore((s) => selectWorktreesByRepo(s))
  const [selectedPaneKey, setSelectedPaneKey] = useState<string | null>(null)
  useCloseOnEscape(closePage)

  const projects = snapshot.filterOptions?.projects ?? []
  const workspaces = useMemo(() => snapshot.workspaces ?? [], [snapshot.workspaces])
  const projectId =
    (pinnedProjectId && projects.some((project) => project.id === pinnedProjectId)
      ? pinnedProjectId
      : null) ??
    workspaces.find((workspace) => workspace.worktreeId === activeWorktreeId)?.repoId ??
    snapshot.cards[0]?.repoId ??
    projects[0]?.id ??
    null

  const worktreeFacts = useMemo(() => {
    const facts = new Map<string, AgentMapWorktreeFacts>()
    for (const worktrees of Object.values(worktreesByRepo ?? {})) {
      for (const worktree of worktrees) {
        facts.set(worktree.id, {
          branch: worktree.branch,
          isMainWorktree: worktree.isMainWorktree
        })
      }
    }
    return facts
  }, [worktreesByRepo])

  const model = useMemo(
    () =>
      buildAgentMapModel({
        repoId: projectId ?? '',
        cards: snapshot.cards,
        workspaces,
        worktreeFacts
      }),
    [projectId, snapshot.cards, workspaces, worktreeFacts]
  )

  const projectCards = useMemo(
    () => snapshot.cards.filter((card) => card.repoId === projectId),
    [snapshot.cards, projectId]
  )
  const selected =
    projectCards.find((card) => card.paneKey === selectedPaneKey) ??
    defaultAgentMapSelection(projectCards)
  const area = selected ? (model.areasById.get(selected.worktreeId) ?? null) : null
  const parentArea = area?.parentWorktreeId
    ? (model.areasById.get(area.parentWorktreeId) ?? null)
    : null
  const parent = selected?.parentPaneKey
    ? (projectCards.find((card) => card.paneKey === selected.parentPaneKey) ?? null)
    : null
  const activeWorkspaceIds = [
    ...new Set(
      sortByUrgency(projectCards)
        .filter(
          (card) => homeSessionState(card) === 'attention' || homeSessionState(card) === 'working'
        )
        .map((card) => card.worktreeId)
    )
  ]
  const activePair =
    activeWorkspaceIds.length >= 2
      ? ([activeWorkspaceIds[0]!, activeWorkspaceIds[1]!] as const)
      : null
  const repo = repos.find((candidate) => candidate.id === projectId && !isFolderRepo(candidate))

  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      <AgentMapHeader
        model={model}
        projects={projects}
        projectId={projectId}
        canShowBranches={Boolean(repo && isGitRepoKind(repo))}
        onProjectChange={(id) => {
          setSelectedPaneKey(null)
          openAgentMapPage(id)
        }}
        onOpenActive={activePair ? () => openPairSideBySide(activePair) : null}
      />
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <AgentMapLegend />
          <div className="scrollbar-sleek min-h-0 flex-1 overflow-auto p-2">
            <AgentMapCanvas
              model={model}
              selection={{
                selectedPaneKey: selected?.paneKey ?? null,
                onSelect: (card) => setSelectedPaneKey(card.paneKey),
                onOpen: openSession
              }}
              onCreateWorktree={
                repo ? () => openHeaderCreateComposer(repo, { pinHost: false }) : null
              }
            />
          </div>
        </div>
        <aside
          aria-label={t('auto.components.agentMap.selectedSession', 'Selected session')}
          className="scrollbar-sleek flex w-75 shrink-0 flex-col gap-3 overflow-y-auto border-l border-border p-4 @max-[52rem]/rail-page:hidden"
        >
          <AgentMapDetail
            card={selected}
            area={area}
            parentArea={parentArea}
            parent={parent}
            onOpen={openSession}
            onSideBySide={
              selected && activeWorktreeId && selected.worktreeId !== activeWorktreeId
                ? openBesideActive
                : null
            }
          />
        </aside>
      </div>
    </RailPage>
  )
}
