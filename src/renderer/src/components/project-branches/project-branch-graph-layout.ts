import type { BranchLane } from './project-branch-lanes'
import type { BranchCommit, BranchLaneGit } from './use-project-branch-git'

export const GRAPH_LABEL_WIDTH = 280
export const GRAPH_ROW_HEIGHT = 48
export const GRAPH_ROW_PITCH = 60
export const GRAPH_TOP = 10
/** Room right of the last head for its session chip. */
const CHIP_RESERVE = 300
const MIN_STEP = 16
const MAX_STEP = 48

export type LaneGeometry = {
  lane: BranchLane
  top: number
  y: number
  /** Where the lane's own line starts; for a child, its fork. */
  startX: number
  headX: number
  /** Parent lane's y where this lane forks off, or null for a root. */
  forkFromY: number | null
  commits: { commit: BranchCommit; x: number }[]
  /** x of the lane's newest commit, or its start when it has none. */
  tipX: number
}

export type GraphGeometry = { width: number; height: number; lanes: LaneGeometry[] }

/**
 * Lays lanes out like a git graph, compactly: a lane forks off its parent `behind` commits before the
 * parent's tip, then its own commits follow one column each. Spacing carries no meaning beyond order.
 */
export function layoutBranchGraph(
  lanes: readonly BranchLane[],
  gitByLane: Readonly<Record<string, BranchLaneGit | undefined>>,
  availableWidth: number
): GraphGeometry {
  const laneIds = new Set(lanes.map((lane) => lane.id))
  const colsByLane = new Map<string, number[]>()
  const forkCol = new Map<string, number>()
  const headCol = new Map<string, number>()
  // Lanes arrive parent first, so each parent's columns exist before its children need them.
  for (const lane of lanes) {
    const git = gitByLane[lane.id]
    const count = git?.commits.length ?? 0
    let firstCol = 0
    if (lane.parentLaneId && laneIds.has(lane.parentLaneId)) {
      const parentCols = colsByLane.get(lane.parentLaneId) ?? []
      const tipIndex = parentCols.length - 1 - (git?.behind ?? 0)
      const fork =
        tipIndex >= 0
          ? parentCols[tipIndex]
          : (parentCols[0] ?? (forkCol.get(lane.parentLaneId) ?? -1) + 1) - 0.5
      forkCol.set(lane.id, fork)
      firstCol = fork + 1
    }
    const cols = Array.from({ length: count }, (_, i) => firstCol + i)
    colsByLane.set(lane.id, cols)
    headCol.set(lane.id, (cols.at(-1) ?? firstCol - 1) + 1)
  }
  const minCol = Math.min(0, ...forkCol.values())
  const columns = Math.max(1, ...[...headCol.values()].map((col) => col - minCol + 1))
  const step = Math.min(
    MAX_STEP,
    Math.max(MIN_STEP, (availableWidth - GRAPH_LABEL_WIDTH - CHIP_RESERVE) / (columns + 0.5))
  )
  const x = (col: number): number => GRAPH_LABEL_WIDTH + step * (col - minCol + 1)

  const geometry: LaneGeometry[] = lanes.map((lane, index) => {
    const top = GRAPH_TOP + index * GRAPH_ROW_PITCH
    const own = colsByLane.get(lane.id) ?? []
    const commits = (gitByLane[lane.id]?.commits ?? []).map((commit, i) => ({
      commit,
      x: x(own[i] ?? 0)
    }))
    const fork = forkCol.get(lane.id)
    // A parent's line reaches back to its earliest child fork.
    const childForks = lanes
      .filter((child) => child.parentLaneId === lane.id)
      .map((child) => forkCol.get(child.id))
      .filter((col): col is number => col !== undefined)
    const head = headCol.get(lane.id) ?? 0
    const startCol = fork ?? Math.min(own[0] ?? head - 1, ...childForks)
    return {
      lane,
      top,
      y: top + GRAPH_ROW_HEIGHT / 2,
      startX: x(startCol),
      headX: x(head),
      forkFromY: null,
      commits,
      tipX: commits.at(-1)?.x ?? x(startCol)
    }
  })
  const yByLane = new Map(geometry.map((lane) => [lane.lane.id, lane.y]))
  for (const lane of geometry) {
    lane.forkFromY = lane.lane.parentLaneId ? (yByLane.get(lane.lane.parentLaneId) ?? null) : null
  }
  const maxHeadX = Math.max(0, ...geometry.map((lane) => lane.headX))
  return {
    width: Math.max(availableWidth, maxHeadX + CHIP_RESERVE),
    height: GRAPH_TOP * 2 + Math.max(0, lanes.length - 1) * GRAPH_ROW_PITCH + GRAPH_ROW_HEIGHT,
    lanes: geometry
  }
}
