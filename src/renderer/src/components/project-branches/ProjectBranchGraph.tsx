import { useMemo, useState } from 'react'
import { GitFork } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { AgentStateDot, type AgentDotState } from '@/components/agent/status/AgentStateDot'
import { usePrefersReducedMotion } from '@/hooks/theme/usePrefersReducedMotion'
import { useMeasuredWidth } from '../right-sidebar/layout/right-sidebar-measured-width'
import { HOME_CARD_CLASS } from '../home/home-card'
import { homeSessionStateLabel, type HomeSessionState } from '../home/home-session-state'
import {
  GRAPH_ROW_HEIGHT,
  layoutBranchGraph,
  type LaneGeometry
} from './project-branch-graph-layout'
import type { BranchLane } from './project-branch-lanes'
import { laneSession } from './project-branch-session'
import { BranchLaneHead, BranchLaneLabel } from './ProjectBranchGraphMarks'
import type { BranchLaneGit } from './use-project-branch-git'

const CORNER = 8
const LEGEND: { dot: AgentDotState; state: HomeSessionState }[] = [
  { dot: 'working', state: 'working' },
  { dot: 'waiting', state: 'attention' },
  { dot: 'done', state: 'done' },
  { dot: 'idle', state: 'idle' }
]

function lanePath(lane: LaneGeometry, endX: number): string {
  if (lane.forkFromY === null) {
    return `M ${lane.startX} ${lane.y} H ${endX}`
  }
  const down = lane.y > lane.forkFromY ? 1 : -1
  const corner = Math.min(
    CORNER,
    Math.abs(lane.y - lane.forkFromY),
    Math.max(0, endX - lane.startX)
  )
  return [
    `M ${lane.startX} ${lane.forkFromY}`,
    `V ${lane.y - down * corner}`,
    `Q ${lane.startX} ${lane.y} ${lane.startX + corner} ${lane.y}`,
    `H ${endX}`
  ].join(' ')
}

function LaneStroke({
  lane,
  animate
}: {
  lane: LaneGeometry
  animate: boolean
}): React.JSX.Element {
  const working = laneSession(lane.lane).state === 'working'
  const color = `var(${lane.lane.colorVar})`
  // A working session's unfinished stretch, from the last commit to the head, is dashed.
  const solidEnd = working ? Math.max(lane.tipX, lane.startX) : lane.headX
  return (
    <g stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={lanePath(lane, solidEnd)} />
      {working && lane.headX > solidEnd ? (
        <path d={`M ${solidEnd} ${lane.y} H ${lane.headX}`} strokeDasharray="3 6">
          {animate ? (
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-9"
              dur="0.8s"
              repeatCount="indefinite"
            />
          ) : null}
        </path>
      ) : null}
      {lane.commits.map(({ commit, x }) => (
        <circle key={commit.id} cx={x} cy={lane.y} r={4} fill="var(--card)" strokeWidth={2}>
          <title>{commit.subject}</title>
        </circle>
      ))}
    </g>
  )
}

export function ProjectBranchGraph({
  lanes,
  gitByLane
}: {
  lanes: readonly BranchLane[]
  gitByLane: Readonly<Record<string, BranchLaneGit | undefined>>
}): React.JSX.Element {
  const t = useTranslate()
  const reducedMotion = usePrefersReducedMotion()
  const [width, setWidth] = useState<number | null>(null)
  const measureRef = useMeasuredWidth(setWidth)
  const graph = useMemo(
    () =>
      // The measured box includes the 14px side padding on each side.
      layoutBranchGraph(lanes, gitByLane, Math.max(0, (width ?? 0) - 28)),
    [lanes, gitByLane, width]
  )
  const title = t('auto.components.projectBranches.graphTitle', 'Branch graph')
  return (
    <section aria-label={title} className={cn(HOME_CARD_CLASS, 'overflow-hidden')}>
      <div className="flex h-10 items-center gap-2 px-3.5 text-sm font-medium">
        <GitFork className="size-4 shrink-0" aria-hidden />
        <h2 className="min-w-0 truncate">{title}</h2>
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-normal text-muted-foreground">
          {LEGEND.map((item) => (
            <span key={item.state} className="inline-flex items-center gap-1.5">
              <AgentStateDot state={item.dot} title={null} />
              {homeSessionStateLabel(item.state, t)}
            </span>
          ))}
        </div>
      </div>
      <div ref={measureRef} className="scrollbar-sleek overflow-x-auto px-3.5 pb-3.5">
        {width === null ? null : (
          <div className="relative" style={{ width: graph.width, height: graph.height }}>
            {graph.lanes.map((lane) => (
              <div
                key={lane.lane.id}
                aria-hidden
                className="absolute inset-x-0 rounded-xl"
                style={{
                  top: lane.top,
                  height: GRAPH_ROW_HEIGHT,
                  background: `color-mix(in srgb, var(${lane.lane.colorVar}) 6%, var(--card))`
                }}
              />
            ))}
            <svg
              aria-hidden
              className="absolute inset-0 overflow-visible"
              width={graph.width}
              height={graph.height}
            >
              {/* Children first, so a parent's commit dots sit on top of the forks leaving them. */}
              {graph.lanes.toReversed().map((lane) => (
                <LaneStroke key={lane.lane.id} lane={lane} animate={!reducedMotion} />
              ))}
            </svg>
            {graph.lanes.map((lane) => (
              <BranchLaneHead key={lane.lane.id} geometry={lane} />
            ))}
            {graph.lanes.map((lane) => (
              <BranchLaneLabel key={lane.lane.id} geometry={lane} git={gitByLane[lane.lane.id]} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
