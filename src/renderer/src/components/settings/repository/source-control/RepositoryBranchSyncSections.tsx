import type { Repo } from '../../../../../../shared/repository/repo-types'
import { RepositoryForkSyncSection } from './RepositoryForkSyncSection'
import { RepositoryAutoPullSection } from './RepositoryAutoPullSection'

/** Keeping the default branch current: fork sync from upstream, then pulling it into the checkout. */
export function RepositoryBranchSyncSections({
  repo,
  updateRepo,
  forceVisible
}: {
  repo: Repo
  updateRepo: (
    repoId: string,
    updates: Pick<Repo, 'forkSyncMode'> | { autoPullDefaultBranch: boolean | null }
  ) => void
  forceVisible?: boolean
}): React.JSX.Element {
  return (
    <>
      <RepositoryForkSyncSection repo={repo} updateRepo={updateRepo} forceVisible={forceVisible} />
      <RepositoryAutoPullSection repo={repo} updateRepo={updateRepo} forceVisible={forceVisible} />
    </>
  )
}
