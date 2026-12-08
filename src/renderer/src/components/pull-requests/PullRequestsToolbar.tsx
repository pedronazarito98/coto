import { useRef } from 'react'
import { ArrowDownUp, ListFilter } from 'lucide-react'
import type { Repo } from '../../../../shared/repository/repo-types'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { RailPageToolbar } from '@/components/rail-page/RailPageToolbar'
import { RailPageSearch } from '@/components/rail-page/RailPageSearch'
import { ArtifactListSearchField } from '../artifacts/ArtifactListSearchField'
import type { PullRequestFilter, PullRequestSort } from './pull-request-grouping'

export type PullRequestsToolbarProps = {
  query: string
  onQueryChange: (query: string) => void
  /** Hidden on the Issues tab, where the chips do not apply. */
  filters: { id: PullRequestFilter; label: string; count: number | null }[] | null
  filter: PullRequestFilter | null
  onFilterChange: (filter: PullRequestFilter | null) => void
  repos: Repo[]
  hiddenRepoIds: ReadonlySet<string>
  onToggleRepo: (repoId: string) => void
  sort: PullRequestSort
  onSortChange: (sort: PullRequestSort) => void
}

export function PullRequestsToolbar(props: PullRequestsToolbarProps): React.JSX.Element {
  const t = useTranslate()
  const searchRef = useRef<HTMLInputElement>(null)
  const sortLabel =
    props.sort === 'updated'
      ? t('auto.components.pullRequests.sort.updated', 'Updated')
      : t('auto.components.pullRequests.sort.created', 'Created')
  return (
    <RailPageToolbar
      start={
        <div className="flex items-center gap-2">
          <RailPageSearch inputRef={searchRef} hasValue={props.query !== ''} focusTarget="page">
            <ArtifactListSearchField
              inputRef={searchRef}
              query={props.query}
              onQueryChange={props.onQueryChange}
              onClear={() => props.onQueryChange('')}
              label={t('auto.components.pullRequests.search', 'Search pull requests')}
              placeholder={t(
                'auto.components.pullRequests.searchPlaceholder',
                'Title, branch or label'
              )}
            />
          </RailPageSearch>
          {props.filters ? (
            <div role="group" className="flex items-center gap-1.5">
              {props.filters.map((item) => {
                const active = props.filter === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => props.onFilterChange(active ? null : item.id)}
                    className={cn(
                      'inline-flex h-6.5 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      active
                        ? 'bg-foreground text-background'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {item.label}
                    {item.count !== null ? (
                      <span className="tabular-nums opacity-65">{item.count}</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
      }
      end={
        <div className="flex items-center gap-1.5">
          {props.repos.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="toolbar">
                  <ListFilter />
                  {t('auto.components.pullRequests.filters', 'Filters')}
                  {props.hiddenRepoIds.size > 0 ? (
                    <span className="tabular-nums text-muted-foreground">
                      {props.repos.length - props.hiddenRepoIds.size}
                    </span>
                  ) : null}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {props.repos.map((repo) => (
                  <DropdownMenuCheckboxItem
                    key={repo.id}
                    checked={!props.hiddenRepoIds.has(repo.id)}
                    onCheckedChange={() => props.onToggleRepo(repo.id)}
                    onSelect={(event) => event.preventDefault()}
                  >
                    {repo.displayName}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="toolbar">
                <ArrowDownUp />
                {sortLabel}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup
                value={props.sort}
                onValueChange={(value) =>
                  props.onSortChange(value === 'created' ? 'created' : 'updated')
                }
              >
                <DropdownMenuRadioItem value="updated">
                  {t('auto.components.pullRequests.sort.updated', 'Updated')}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="created">
                  {t('auto.components.pullRequests.sort.created', 'Created')}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    />
  )
}
