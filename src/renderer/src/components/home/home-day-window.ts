export type HomeDay = 'yesterday' | 'today' | 'tomorrow'

export const HOME_DAYS: readonly HomeDay[] = ['yesterday', 'today', 'tomorrow']

const DAY_OFFSET: Record<HomeDay, number> = { yesterday: -1, today: 0, tomorrow: 1 }

/** Local midnight `offsetDays` from `now`'s day; setDate keeps DST days at their real length. */
export function startOfLocalDay(now: number, offsetDays = 0): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offsetDays)
  return date.getTime()
}

export function homeDayWindow(now: number, day: HomeDay): { start: number; end: number } {
  const offset = DAY_OFFSET[day]
  return { start: startOfLocalDay(now, offset), end: startOfLocalDay(now, offset + 1) }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** ISO 8601 with the local offset, so GitHub's date qualifiers match the user's day rather than UTC's. */
export function localIsoWithOffset(ms: number): string {
  const date = new Date(ms)
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  )
}

/** GitHub search range for one local day, e.g. `2026-12-05T00:00:00-03:00..2026-12-05T23:59:59-03:00`. */
export function githubDayRange(window: { start: number; end: number }): string {
  return `${localIsoWithOffset(window.start)}..${localIsoWithOffset(window.end - 1000)}`
}
