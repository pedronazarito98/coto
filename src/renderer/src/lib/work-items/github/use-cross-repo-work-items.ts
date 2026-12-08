import { useEffect, useState } from 'react'
import type { GitHubWorkItem } from '../../../../../shared/github/work-items/work-item-types'
import type { GitHubWorkItemRepoArg } from '@/store/github/github-slice-contract'
import { useAppStore } from '@/store'

export type CrossRepoWorkItems =
  | { status: 'loading' }
  | { status: 'failed' }
  /** partial: some repos failed, so an empty list is not proof of no items. */
  | { status: 'loaded'; items: GitHubWorkItem[]; partial: boolean; loadedAt: number }

/** One GitHub search across repos; bump `attempt` to refetch past the cache. */
export function useCrossRepoWorkItems(
  repoArgs: GitHubWorkItemRepoArg[],
  query: string,
  limit: number,
  type: GitHubWorkItem['type'],
  attempt: number
): CrossRepoWorkItems {
  const fetchWorkItemsAcrossRepos = useAppStore((s) => s.fetchWorkItemsAcrossRepos)
  const [result, setResult] = useState<CrossRepoWorkItems>({ status: 'loading' })

  useEffect(() => {
    let stale = false
    // A refetch keeps the loaded list on screen until the new one lands.
    setResult((previous) =>
      attempt > 0 && previous.status === 'loaded' ? previous : { status: 'loading' }
    )
    void fetchWorkItemsAcrossRepos(repoArgs, limit, limit, query, { noCache: attempt > 0 })
      .then((response) => {
        if (stale) {
          return
        }
        if (!response || (response.items.length === 0 && response.failedCount > 0)) {
          setResult({ status: 'failed' })
          return
        }
        setResult({
          status: 'loaded',
          items: response.items.filter((item) => item.type === type),
          partial: response.failedCount > 0,
          loadedAt: Date.now()
        })
      })
      .catch(() => {
        if (!stale) {
          setResult({ status: 'failed' })
        }
      })
    return () => {
      stale = true
    }
  }, [attempt, fetchWorkItemsAcrossRepos, limit, query, repoArgs, type])

  return result
}
