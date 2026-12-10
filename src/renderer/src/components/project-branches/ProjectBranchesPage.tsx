import { useEffect, useMemo, useState } from 'react'
import { BookMarked, LayoutGrid } from 'lucide-react'
import { isGitRepoKind } from '../../../../shared/repository/repo-kind'
import type { Worktree } from '../../../../shared/worktree/types'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { RailPage, RailPageScroll } from '@/components/rail-page/RailPage'
import { RailPageHeader, RailPageSecondaryButton } from '@/components/rail-page/RailPageHeader'
import { useLiveDashboardSnapshot } from '../dashboard/snapshot/useLiveDashboardSnapshot'
import { HomeEmptyNote } from '../home/home-card'
import { ProjectViewSwitch } from '../project-views/ProjectViewSwitch'
import { ProjectBacklogButton } from '../project-views/ProjectBacklogButton'
import { buildBranchLanes, visibleBranchLanes } from './project-branch-lanes'
import { activeLaneWorktreeIds, openActiveLanesSideBySide } from './project-branch-open'
import { ProjectBranchGraph } from './ProjectBranchGraph'
import { ProjectBranchWorktreeCards } from './ProjectBranchWorktreeCards'
import { useProjectBranchGit } from './use-project-branch-git'

const EMPTY_WORKTREES: Worktree[] = []

function useCloseOnEscape(close: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        (target instanceof HTMLElement && target.closest('[role="dialog"]'))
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

function LaneFilter({
  onlyAgents,
  onChange
}: {
  onlyAgents: boolean
  onChange: (onlyAgents: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const options = [
    { value: true, label: t('auto.components.projectBranches.onlyAgents', 'With agents') },
    { value: false, label: t('auto.components.projectBranches.allBranches', 'All branches') }
  ]
  return (
    <div role="group" className="ml-auto flex shrink-0 items-center gap-1">
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={onlyAgents === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-6.5 rounded-full px-2.5 text-xs transition-colors',
            onlyAgents === option.value
              ? 'bg-foreground text-background'
              : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default function ProjectBranchesPage(): React.JSX.Element {
  const t = useTranslate()
  const repoId = useAppStore((s) => s.projectBranchesRepoId)
  const repo = useAppStore((s) => s.repos.find((candidate) => candidate.id === repoId) ?? null)
  const worktrees = useAppStore(
    (s) => (repoId && selectWorktreesByRepo(s)[repoId]) || EMPTY_WORKTREES
  )
  const lineageById = useAppStore((s) => s.worktreeLineageById)
  const closePage = useAppStore((s) => s.closeProjectBranchesPage)
  const openHomePage = useAppStore((s) => s.openHomePage)
  const snapshot = useLiveDashboardSnapshot()
  const [onlyAgents, setOnlyAgents] = useState(true)
  useCloseOnEscape(closePage)

  const repoCards = useMemo(
    () => snapshot.cards.filter((card) => card.repoId === repoId),
    [snapshot.cards, repoId]
  )
  const allLanes = useMemo(
    () => (repo ? buildBranchLanes({ repo, worktrees, lineageById, cards: repoCards }) : []),
    [repo, worktrees, lineageById, repoCards]
  )
  const lanes = useMemo(() => visibleBranchLanes(allLanes, onlyAgents), [allLanes, onlyAgents])
  const gitByLane = useProjectBranchGit(lanes)

  const worktreeCount = allLanes.filter((lane) => !lane.worktree.isMainWorktree).length
  const subagents = repoCards.reduce((sum, card) => sum + (card.subagents?.length ?? 0), 0)
  const activeCount = activeLaneWorktreeIds(allLanes).length

  return (
    <RailPage as="main" tabIndex={-1} className="outline-none">
      <RailPageHeader
        title={
          <span className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={openHomePage}
              className="shrink-0 text-[13px] font-normal text-muted-foreground hover:text-foreground"
            >
              {t('auto.components.sidebar.SidebarNav.home', 'Home')}
            </button>
            <span aria-hidden className="text-[13px] font-normal text-muted-foreground">
              /
            </span>
            <BookMarked className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{repo?.displayName ?? ''}</span>
          </span>
        }
        close={{
          label: t('auto.components.projectBranches.close', 'Close Branches'),
          tooltip: t('auto.components.projectBranches.close', 'Close Branches'),
          onClose: closePage
        }}
        meta={[
          t('auto.components.projectBranches.worktreeCount', '{{count}} worktrees', {
            count: worktreeCount,
            defaultValue_one: '{{count}} worktree'
          }),
          t('auto.components.projectBranches.sessions', '{{count}} sessions', {
            count: repoCards.length,
            defaultValue_one: '{{count}} session'
          }),
          t('auto.components.projectBranches.subagentsLong', '{{count}} subagents', {
            count: subagents,
            defaultValue_one: '{{count}} subagent'
          })
        ].join(' · ')}
        actions={
          <>
            <ProjectViewSwitch
              view="project-branches"
              repoId={repoId}
              canShowBranches={Boolean(repo && isGitRepoKind(repo))}
            />
            <ProjectBacklogButton repoId={repoId} />
            {activeCount >= 2 ? (
              <RailPageSecondaryButton
                icon={<LayoutGrid className="size-4" />}
                label={t(
                  'auto.components.projectBranches.openSideBySide',
                  'Open active side by side'
                )}
                aria-label={t(
                  'auto.components.projectBranches.openSideBySide',
                  'Open active side by side'
                )}
                onClick={() => openActiveLanesSideBySide(allLanes)}
              />
            ) : null}
          </>
        }
      />
      <RailPageScroll className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto">
        <div className="flex w-full flex-col gap-5 px-(--rail-page-gutter) pt-3.5 pb-6">
          {!repo || !isGitRepoKind(repo) ? (
            <HomeEmptyNote>
              {t(
                'auto.components.projectBranches.notGit',
                'This project is a folder, not a git repository, so it has no branches to show.'
              )}
            </HomeEmptyNote>
          ) : (
            <>
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                <span className="min-w-0">
                  {t(
                    'auto.components.projectBranches.caption',
                    'Each rail is a branch; each dot, a commit.'
                  )}
                </span>
                <LaneFilter onlyAgents={onlyAgents} onChange={setOnlyAgents} />
              </div>
              <ProjectBranchGraph lanes={lanes} gitByLane={gitByLane} />
              <ProjectBranchWorktreeCards repo={repo} lanes={lanes} gitByLane={gitByLane} />
            </>
          )}
        </div>
      </RailPageScroll>
    </RailPage>
  )
}
