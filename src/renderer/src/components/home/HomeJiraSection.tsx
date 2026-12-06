import { useEffect, useState } from 'react'
import type { JiraIssue } from '../../../../shared/jira/jira-types'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '@/components/ui/button'
import { HOME_CARD_CLASS, HomeEmptyNote, HomeSection } from './home-card'

const JIRA_LIMIT = 30
// Jira's fixed status categories: "new" is to do, "indeterminate" is in progress.
const COLUMN_CATEGORIES = ['indeterminate', 'new'] as const

function JiraCard({ issue }: { issue: JiraIssue }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={(event) => openAppHttpLink(issue.url, { event })}
      className={cn(
        HOME_CARD_CLASS,
        'flex min-w-0 flex-col gap-1.5 p-3.5 text-left transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      )}
    >
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {issue.issueType.iconUrl ? (
          <img src={issue.issueType.iconUrl} alt="" className="size-3.5" />
        ) : null}
        <span className="font-mono">{issue.key}</span>
        {issue.priority?.name ? <span className="ml-auto">{issue.priority.name}</span> : null}
      </span>
      <span className="line-clamp-2 text-[13px] font-medium">{issue.title}</span>
      <span className="truncate text-xs text-muted-foreground">{issue.status.name}</span>
    </button>
  )
}

export function HomeJiraSection(): React.JSX.Element | null {
  const t = useTranslate()
  const connected = useAppStore((s) => s.jiraStatus.connected)
  const statusChecked = useAppStore((s) => s.jiraStatusChecked)
  const listJiraIssues = useAppStore((s) => s.listJiraIssues)
  const openTaskPage = useAppStore((s) => s.openTaskPage)
  const [issues, setIssues] = useState<JiraIssue[] | null>(null)

  useEffect(() => {
    if (!statusChecked) {
      void useAppStore.getState().checkJiraConnection()
    }
  }, [statusChecked])

  useEffect(() => {
    if (!connected) {
      return
    }
    let stale = false
    void listJiraIssues('assigned', JIRA_LIMIT)
      .then((result) => {
        if (!stale) {
          setIssues(result)
        }
      })
      .catch(() => {
        if (!stale) {
          setIssues([])
        }
      })
    return () => {
      stale = true
    }
  }, [connected, listJiraIssues])

  const title = t('auto.components.home.jira', 'Jira')
  if (!statusChecked) {
    return null
  }
  if (!connected) {
    return (
      <HomeSection title={title}>
        <HomeEmptyNote
          action={
            <Button variant="outline" size="sm" onClick={() => openTaskPage()}>
              {t('auto.components.home.connectJira', 'Connect Jira')}
            </Button>
          }
        >
          {t(
            'auto.components.home.jiraDisconnected',
            'Connect Jira to see the issues assigned to you.'
          )}
        </HomeEmptyNote>
      </HomeSection>
    )
  }
  const open = (issues ?? []).filter((issue) => issue.status.categoryKey !== 'done')
  const columns = COLUMN_CATEGORIES.map((category) => ({
    category,
    label:
      category === 'indeterminate'
        ? t('auto.components.home.jiraInProgress', 'In progress')
        : t('auto.components.home.jiraToDo', 'To do'),
    issues: open.filter((issue) => issue.status.categoryKey === category)
  }))
  return (
    <HomeSection title={title} count={issues ? open.length : undefined}>
      {issues !== null && open.length === 0 ? (
        <HomeEmptyNote>
          {t('auto.components.home.noJiraIssues', 'No open issues assigned to you.')}
        </HomeEmptyNote>
      ) : (
        <div className="grid grid-cols-1 gap-3 @min-[48rem]/rail-page:grid-cols-2">
          {columns.map((column) => (
            <div key={column.category} className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                {column.label}
                <span className="tabular-nums">{column.issues.length}</span>
              </div>
              {column.issues.map((issue) => (
                <JiraCard key={issue.id} issue={issue} />
              ))}
            </div>
          ))}
        </div>
      )}
    </HomeSection>
  )
}
