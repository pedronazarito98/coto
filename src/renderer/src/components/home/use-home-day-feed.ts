import { useEffect, useState } from 'react'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { GitHubWorkItemRepoArg } from '@/store/github/github-slice-contract'
import { hasAutomationSchedule } from '../../../../shared/automation-event-triggers'
import { nextAutomationOccurrenceAfter } from '../../../../shared/automations/scheduling/automation-schedule-occurrences'
import { useAppStore } from '@/store'
import { listAutomationsForTarget } from '../automations/hosts/automation-host-client'
import { useHomeGitHubRepoArgs } from './use-home-github-repo-args'
import { githubDayRange, homeDayWindow, startOfLocalDay, type HomeDay } from './home-day-window'

export type HomeDayItemKind = 'merged' | 'review' | 'jiraDone' | 'jiraDue' | 'automation'

export type HomeDayItem = {
  id: string
  kind: HomeDayItemKind
  title: string
  /** Issue key, PR number or run time; the card formats it. */
  detail?: string
  at?: number
  url?: string
}

export type HomeDayFeed = { loading: boolean; items: Record<HomeDay, HomeDayItem[]> }

const PER_QUERY_LIMIT = 10
const EMPTY_ITEMS: Record<HomeDay, HomeDayItem[]> = { yesterday: [], today: [], tomorrow: [] }

async function readMergedPullRequests(
  fetchAcross: ReturnType<typeof useAppStore.getState>['fetchWorkItemsAcrossRepos'],
  repoArgs: GitHubWorkItemRepoArg[],
  window: { start: number; end: number }
): Promise<HomeDayItem[]> {
  const result = await fetchAcross(
    repoArgs,
    PER_QUERY_LIMIT,
    PER_QUERY_LIMIT,
    `is:pr author:@me merged:${githubDayRange(window)}`
  )
  return (result?.items ?? [])
    .filter((item) => item.type === 'pr')
    .map((item) => ({
      id: `merged:${item.id}`,
      kind: 'merged',
      title: item.title,
      detail: `#${item.number}`,
      url: item.url
    }))
}

async function readJira(jql: string, kind: HomeDayItemKind): Promise<HomeDayItem[]> {
  const issues = await useAppStore.getState().searchJiraIssues(jql, PER_QUERY_LIMIT)
  return issues.map((issue) => ({
    id: `${kind}:${issue.key}`,
    kind,
    title: issue.title,
    detail: issue.key,
    url: issue.url
  }))
}

async function readTomorrowAutomations(now: number): Promise<HomeDayItem[]> {
  const { start, end } = homeDayWindow(now, 'tomorrow')
  const automations = await listAutomationsForTarget({ kind: 'local' })
  return automations
    .flatMap((automation): HomeDayItem[] => {
      if (!automation.enabled || !hasAutomationSchedule(automation)) {
        return []
      }
      try {
        const at = nextAutomationOccurrenceAfter(
          automation.rrule,
          automation.dtstart,
          start - 1,
          automation.timezone
        )
        return at < end
          ? [{ id: `automation:${automation.id}`, kind: 'automation', title: automation.name, at }]
          : []
      } catch {
        return []
      }
    })
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
}

function settled(result: PromiseSettledResult<HomeDayItem[]>): HomeDayItem[] {
  return result.status === 'fulfilled' ? result.value : []
}

/** What closed yesterday and today, and what is due or scheduled tomorrow, from GitHub, Jira and local automations. */
export function useHomeDayFeed(gitRepos: readonly Repo[], now: number): HomeDayFeed {
  const repoArgs = useHomeGitHubRepoArgs(gitRepos)
  const jiraConnected = useAppStore((s) => s.jiraStatus.connected)
  const [feed, setFeed] = useState<HomeDayFeed>({ loading: true, items: EMPTY_ITEMS })
  // Re-read when the local day rolls over, not on every clock tick.
  const dayStart = startOfLocalDay(now)

  useEffect(() => {
    let stale = false
    const fetchAcross = useAppStore.getState().fetchWorkItemsAcrossRepos
    const hasGitHub = repoArgs.length > 0
    const none = Promise.resolve<HomeDayItem[]>([])
    const reads = [
      hasGitHub
        ? readMergedPullRequests(fetchAcross, repoArgs, homeDayWindow(dayStart, 'yesterday'))
        : none,
      hasGitHub
        ? readMergedPullRequests(fetchAcross, repoArgs, homeDayWindow(dayStart, 'today'))
        : none,
      jiraConnected
        ? readJira(
            'assignee = currentUser() AND statusCategory = Done AND resolved >= startOfDay(-1) AND resolved < startOfDay()',
            'jiraDone'
          )
        : none,
      jiraConnected
        ? readJira(
            'assignee = currentUser() AND statusCategory = Done AND resolved >= startOfDay()',
            'jiraDone'
          )
        : none,
      jiraConnected
        ? readJira(
            'assignee = currentUser() AND statusCategory != Done AND duedate >= startOfDay(1) AND duedate < startOfDay(2)',
            'jiraDue'
          )
        : none,
      hasGitHub
        ? fetchAcross(
            repoArgs,
            PER_QUERY_LIMIT,
            PER_QUERY_LIMIT,
            'is:pr is:open review-requested:@me'
          ).then((result): HomeDayItem[] =>
            (result?.items ?? [])
              .filter((item) => item.type === 'pr')
              .map((item) => ({
                id: `review:${item.id}`,
                kind: 'review',
                title: item.title,
                detail: `#${item.number}`,
                url: item.url
              }))
          )
        : none,
      readTomorrowAutomations(dayStart)
    ]
    void Promise.allSettled(reads).then((results) => {
      if (stale) {
        return
      }
      const [
        mergedYesterday,
        mergedToday,
        jiraYesterday,
        jiraToday,
        jiraDue,
        reviews,
        automations
      ] = results.map(settled)
      setFeed({
        loading: false,
        items: {
          yesterday: [...mergedYesterday, ...jiraYesterday],
          today: [...mergedToday, ...jiraToday],
          tomorrow: [...automations, ...jiraDue, ...reviews]
        }
      })
    })
    return () => {
      stale = true
    }
  }, [dayStart, jiraConnected, repoArgs])

  return feed
}
