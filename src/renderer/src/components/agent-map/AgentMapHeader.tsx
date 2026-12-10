import { ChevronDown, Columns2 } from 'lucide-react'
import type { DashboardFilterOption } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { BreadcrumbButton } from '@/components/ui/breadcrumb-button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { AgentStateDot, agentStateLabel } from '@/components/agent/status/AgentStateDot'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { ProjectViewSwitch } from '../project-views/ProjectViewSwitch'
import { ProjectBacklogButton } from '../project-views/ProjectBacklogButton'
import type { AgentMapModel } from './agent-map-model'

function ProjectPicker({
  projects,
  projectId,
  onChange
}: {
  projects: readonly DashboardFilterOption[]
  projectId: string | null
  onChange: (projectId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const current = projects.find((project) => project.id === projectId)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="toolbar"
          className="-ml-1 min-w-0"
          aria-label={t('auto.components.agentMap.pickProject', 'Choose project')}
        >
          <span className="min-w-0 truncate">
            {current?.label ?? t('auto.components.agentMap.noProject', 'No project')}
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-48">
        <DropdownMenuRadioGroup value={projectId ?? ''} onValueChange={onChange}>
          {projects.map((project) => (
            <DropdownMenuRadioItem key={project.id} value={project.id}>
              {project.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AgentMapHeader({
  model,
  projects,
  projectId,
  canShowBranches,
  onProjectChange,
  onOpenActive
}: {
  model: AgentMapModel
  projects: readonly DashboardFilterOption[]
  projectId: string | null
  canShowBranches: boolean
  onProjectChange: (projectId: string) => void
  /** Null while fewer than two workspaces have a live session. */
  onOpenActive: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const openHomePage = useAppStore((s) => s.openHomePage)
  const closePage = useAppStore((s) => s.closeAgentMapPage)
  return (
    <RailPageHeader
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-[13px] font-normal">
            <BreadcrumbButton onClick={openHomePage}>
              {t('auto.components.sidebar.SidebarNav.home', 'Home')}
            </BreadcrumbButton>
          </span>
          <span aria-hidden className="text-[13px] font-normal text-muted-foreground">
            /
          </span>
          <ProjectPicker projects={projects} projectId={projectId} onChange={onProjectChange} />
        </span>
      }
      close={{
        label: t('auto.components.agentMap.close', 'Close agent map'),
        tooltip: t('auto.components.agentMap.close', 'Close agent map'),
        onClose: closePage
      }}
      meta={[
        t('auto.components.agentMap.worktreeCount', '{{count}} worktrees', {
          count: model.worktreeCount,
          defaultValue_one: '{{count}} worktree'
        }),
        t('auto.components.agentMap.sessionCount', '{{count}} sessions', {
          count: model.sessionCount,
          defaultValue_one: '{{count}} session'
        }),
        t('auto.components.agentMap.subagentCount', '{{count}} subagents', {
          count: model.subagentCount,
          defaultValue_one: '{{count}} subagent'
        })
      ].join(' · ')}
      actions={
        <>
          <ProjectViewSwitch
            view="agent-map"
            repoId={projectId}
            canShowBranches={canShowBranches}
          />
          <ProjectBacklogButton repoId={projectId} />
          <Button
            variant="outline"
            size="toolbar"
            disabled={!onOpenActive}
            onClick={onOpenActive ?? undefined}
          >
            <Columns2 aria-hidden />
            {t('auto.components.agentMap.openActive', 'Open active side by side')}
          </Button>
        </>
      }
    />
  )
}

const LEGEND_STATES = ['working', 'waiting', 'done', 'idle'] as const

export function AgentMapLegend(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-(--rail-page-gutter) pt-2.5 text-xs text-muted-foreground">
      <span>
        {t(
          'auto.components.agentMap.hint',
          'Each colored area is a worktree; child worktrees sit inside their parent.'
        )}
      </span>
      <ul className="ml-auto flex items-center gap-3.5">
        {LEGEND_STATES.map((state) => (
          <li key={state} className="inline-flex items-center gap-1.5">
            <AgentStateDot state={state} size="sm" title={null} />
            {agentStateLabel(state, t)}
          </li>
        ))}
      </ul>
    </div>
  )
}
