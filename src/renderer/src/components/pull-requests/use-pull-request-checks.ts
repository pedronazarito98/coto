import { useEffect, useEffectEvent, useState } from 'react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { PRCheckDetail, PRCheckRunDetails } from '../../../../shared/github/checks/check-types'
import { getBrokenChecks } from '../../../../shared/source-control/checks/pr-checks-fix-prompt'
import { useAppStore } from '@/store'

export type PullRequestChecksState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'loaded'; checks: PRCheckDetail[]; failure: string | null }

/** The first annotation of a failed check, as "path:line" over its message. */
function firstFailureExcerpt(details: PRCheckRunDetails | null): string | null {
  const annotation = details?.annotations.find((entry) => entry.message.trim())
  if (!annotation) {
    return null
  }
  const where = annotation.path
    ? `${annotation.path}${annotation.startLine ? `:${annotation.startLine}` : ''}\n`
    : ''
  return `${where}${annotation.message.trim()}`
}

/** Check runs of the previewed PR, plus a short excerpt of the first failure. */
export function usePullRequestChecks(item: GitHubWorkItem | null): PullRequestChecksState {
  const repoPath = useAppStore((s) =>
    item ? (s.repos.find((repo) => repo.id === item.repoId)?.path ?? null) : null
  )
  const [state, setState] = useState<PullRequestChecksState>({ status: 'loading' })
  const itemKey = item ? `${item.repoId}#${item.number}@${item.headSha ?? ''}` : null

  const load = useEffectEvent((isStale: () => boolean): void => {
    if (!item || !repoPath) {
      return
    }
    setState({ status: 'loading' })
    const store = useAppStore.getState()
    const options = { repoId: item.repoId }
    void store
      .fetchPRChecks(repoPath, item.number, item.branchName, item.headSha, item.prRepo, options)
      .then(async (checks) => {
        const broken = getBrokenChecks(checks)[0]
        const details = broken
          ? await store
              .fetchPRCheckDetails(
                repoPath,
                {
                  checkRunId: broken.checkRunId,
                  workflowRunId: broken.workflowRunId,
                  checkName: broken.name,
                  url: broken.url,
                  prRepo: item.prRepo
                },
                options
              )
              .catch(() => null)
          : null
        if (!isStale()) {
          setState({ status: 'loaded', checks, failure: firstFailureExcerpt(details) })
        }
      })
      .catch(() => {
        if (!isStale()) {
          setState({ status: 'failed' })
        }
      })
  })

  // Keyed on the PR, not the object: list refreshes hand over new objects for the same PR.
  useEffect(() => {
    let stale = false
    load(() => stale)
    return () => {
      stale = true
    }
  }, [itemKey, repoPath])

  return state
}
