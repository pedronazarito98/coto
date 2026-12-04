import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { DefaultBranchAutoPullResult } from '../../../../../../shared/git/remotes/default-branch-auto-pull'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsSegmentedControl } from '../../form-controls/SettingsFormControls'
import { useAppStore } from '@/store/index'
import { useDefaultBranchAutoPullRecord } from '@/store/repos/default-branch-auto-pull-results'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { searchKeywords } from '../../search/settings-search-keywords'

type AutoPullMode = 'inherit' | 'on' | 'off'

type RepositoryAutoPullSectionProps = {
  repo: Repo
  updateRepo: (repoId: string, updates: { autoPullDefaultBranch: boolean | null }) => void
  forceVisible?: boolean
}

function describeResult(result: DefaultBranchAutoPullResult, t: Translate): string {
  switch (result.status) {
    case 'pulled':
      return result.commits === 1
        ? t(
            'auto.components.settings.RepositoryAutoPullSection.pulledSingular',
            'Fast-forwarded {{branch}} by 1 commit from {{upstream}}.',
            { branch: result.branch, upstream: result.upstream }
          )
        : t(
            'auto.components.settings.RepositoryAutoPullSection.pulledPlural',
            'Fast-forwarded {{branch}} by {{count}} commits from {{upstream}}.',
            { branch: result.branch, count: result.commits, upstream: result.upstream }
          )
    case 'up_to_date':
      return t(
        'auto.components.settings.RepositoryAutoPullSection.upToDate',
        '{{branch}} is up to date with {{upstream}}.',
        { branch: result.branch, upstream: result.upstream }
      )
    case 'failed':
      return t('auto.components.settings.RepositoryAutoPullSection.failed', 'Failed: {{message}}', {
        message: result.message
      })
    case 'skipped': {
      const reasons: Record<typeof result.reason, string> = {
        not_git_repo: t(
          'auto.components.settings.RepositoryAutoPullSection.notGit',
          'not a Git repository'
        ),
        detached_head: t(
          'auto.components.settings.RepositoryAutoPullSection.detached',
          'HEAD is detached'
        ),
        no_default_branch: t(
          'auto.components.settings.RepositoryAutoPullSection.noDefault',
          'default branch is unknown'
        ),
        not_default_branch: t(
          'auto.components.settings.RepositoryAutoPullSection.otherBranch',
          'not on the default branch'
        ),
        no_upstream: t(
          'auto.components.settings.RepositoryAutoPullSection.noUpstream',
          'no upstream'
        ),
        operation_in_progress: t(
          'auto.components.settings.RepositoryAutoPullSection.inProgress',
          'a merge, rebase or cherry-pick is in progress'
        ),
        uncommitted_changes: t(
          'auto.components.settings.RepositoryAutoPullSection.dirty',
          'uncommitted changes or untracked files'
        ),
        local_commits: t(
          'auto.components.settings.RepositoryAutoPullSection.ahead',
          'local commits not on upstream'
        ),
        agent_running: t(
          'auto.components.settings.RepositoryAutoPullSection.agent',
          'an agent is running in it'
        ),
        unsaved_editor_changes: t(
          'auto.components.settings.RepositoryAutoPullSection.unsavedEditor',
          'a file open in the editor has unsaved changes'
        ),
        ignored_files_in_the_way: t(
          'auto.components.settings.RepositoryAutoPullSection.ignoredInTheWay',
          'a local ignored file would be overwritten'
        ),
        unsupported_host: t(
          'auto.components.settings.RepositoryAutoPullSection.unsupportedHost',
          "this project's host runs an older Coto"
        )
      }
      return t(
        'auto.components.settings.RepositoryAutoPullSection.skipped',
        'Skipped: {{reason}}.',
        {
          reason: reasons[result.reason]
        }
      )
    }
  }
}

export function RepositoryAutoPullSection({
  repo,
  updateRepo,
  forceVisible
}: RepositoryAutoPullSectionProps): React.JSX.Element | null {
  const t = useTranslate()
  const globalDefault = useAppStore((s) => s.settings?.autoPullDefaultBranch === true)
  const record = useDefaultBranchAutoPullRecord(repo.id)
  if (repo.kind === 'folder') {
    return null
  }
  const mode: AutoPullMode =
    repo.autoPullDefaultBranch === undefined ? 'inherit' : repo.autoPullDefaultBranch ? 'on' : 'off'
  const title = t(
    'auto.components.settings.RepositoryAutoPullSection.title',
    'Automatically pull default branch'
  )
  const description = t(
    'auto.components.settings.RepositoryAutoPullSection.description',
    'Fast-forward the checkout on the default branch from its upstream. Coto skips it if it has local changes, untracked files, local commits, an operation in progress, unsaved editor changes, or a running agent.'
  )
  return (
    <SearchableSetting
      title={title}
      description={description}
      keywords={searchKeywords(
        [
          repo.displayName,
          { key: 'auto.components.settings.repository.search.autoPull', fallback: 'auto pull' },
          {
            key: 'auto.components.settings.repository.search.fastForward',
            fallback: 'fast-forward'
          },
          {
            key: 'auto.components.settings.repository.search.defaultBranch',
            fallback: 'default branch'
          }
        ],
        t
      )}
      className="space-y-3 py-3"
      forceVisible={forceVisible}
    >
      <div className="min-w-0 space-y-1">
        <div className="text-sm font-semibold">{title}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
        {mode === 'inherit' ? (
          <p className="text-xs text-muted-foreground">
            {globalDefault
              ? t(
                  'auto.components.settings.RepositoryAutoPullSection.inheritOn',
                  'Default follows the Git setting, which is on.'
                )
              : t(
                  'auto.components.settings.RepositoryAutoPullSection.inheritOff',
                  'Default follows the Git setting, which is off.'
                )}
          </p>
        ) : null}
        {record ? (
          <p className="text-xs text-muted-foreground">
            {t('auto.components.settings.RepositoryAutoPullSection.lastRun', 'Last run: {{text}}', {
              text: describeResult(record.result, t)
            })}
          </p>
        ) : null}
      </div>
      <SettingsSegmentedControl<AutoPullMode>
        value={mode}
        onChange={(next) => {
          if (next !== mode) {
            updateRepo(repo.id, {
              autoPullDefaultBranch: next === 'inherit' ? null : next === 'on'
            })
          }
        }}
        ariaLabel={title}
        size="sm"
        options={[
          {
            value: 'inherit',
            label: t('auto.components.settings.RepositoryAutoPullSection.inherit', 'Default')
          },
          { value: 'on', label: t('auto.components.settings.RepositoryAutoPullSection.on', 'On') },
          {
            value: 'off',
            label: t('auto.components.settings.RepositoryAutoPullSection.off', 'Off')
          }
        ]}
      />
    </SearchableSetting>
  )
}
