import type { DashboardCard } from '../../../../shared/agent-status/presentation/dashboard-snapshot'

export const SESSION_GRID_MAX_TILES = 4

/** Keep pins whose agents are still live, in pin order; seed with the newest live terminals when nothing is pinned. */
export function resolveSessionGridTiles(
  pinned: readonly string[],
  cards: readonly DashboardCard[]
): DashboardCard[] {
  const byKey = new Map(cards.map((card) => [card.paneKey, card]))
  const kept = pinned.flatMap((key) => {
    const card = byKey.get(key)
    return card ? [card] : []
  })
  if (kept.length > 0 || pinned.length > 0) {
    return kept.slice(0, SESSION_GRID_MAX_TILES)
  }
  return [...cards]
    .filter((card) => card.ptyId !== null && card.bucket !== 'done')
    .sort((a, b) => b.stateChangedAt - a.stateChangedAt)
    .slice(0, 2)
}

/** Columns × rows that keep tiles as square as a wide window allows. */
export function sessionGridTemplate(count: number): string {
  if (count <= 1) {
    return 'grid-cols-1 grid-rows-1'
  }
  if (count === 2) {
    return 'grid-cols-2 grid-rows-1'
  }
  return 'grid-cols-2 grid-rows-2'
}
