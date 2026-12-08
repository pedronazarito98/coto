import type { CSSProperties } from 'react'
import { AGENT_MAP_LANE_COUNT } from './agent-map-model'

// Each worktree is a branch lane, so the map borrows the git graph's lane colors.
const LANE_COLORS: readonly string[] = [
  'var(--git-graph-ref)',
  'var(--git-graph-lane-5)',
  'var(--git-graph-lane-4)',
  'var(--git-graph-lane-2)',
  'var(--git-graph-lane-3)'
]

function laneColor(lane: number | null): string {
  return lane === null ? 'var(--muted-foreground)' : LANE_COLORS[lane % AGENT_MAP_LANE_COUNT]!
}

export function laneAreaStyle(lane: number | null): CSSProperties {
  const color = laneColor(lane)
  return {
    backgroundColor: `color-mix(in srgb, ${color} 5%, var(--background))`,
    borderColor: `color-mix(in srgb, ${color} 28%, var(--background))`
  }
}

export function laneChipStyle(lane: number | null): CSSProperties {
  const color = laneColor(lane)
  return {
    backgroundColor: `color-mix(in srgb, ${color} 10%, var(--background))`,
    color: `color-mix(in srgb, ${color} 70%, var(--foreground))`
  }
}

export function laneDotStyle(lane: number | null): CSSProperties {
  return { backgroundColor: laneColor(lane) }
}
