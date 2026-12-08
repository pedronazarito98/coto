import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type ProjectView = 'agent-map' | 'project-branches'

/** Switches one project between its agent map and its Branches page; Branches needs a git repo. */
export function ProjectViewSwitch({
  view,
  repoId,
  canShowBranches
}: {
  view: ProjectView
  repoId: string | null
  canShowBranches: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const openAgentMapPage = useAppStore((s) => s.openAgentMapPage)
  const openProjectBranchesPage = useAppStore((s) => s.openProjectBranchesPage)
  return (
    <ToggleGroup
      type="single"
      variant="segmented-pill"
      spacing={0.5}
      value={view}
      aria-label={t('auto.components.projectViews.label', 'Project view')}
      onValueChange={(next) => {
        if (!repoId || next === view) {
          return
        }
        if (next === 'agent-map') {
          openAgentMapPage(repoId)
        } else if (next === 'project-branches') {
          openProjectBranchesPage(repoId)
        }
      }}
    >
      <ToggleGroupItem value="agent-map" disabled={!repoId}>
        {t('auto.components.projectViews.map', 'Map')}
      </ToggleGroupItem>
      <ToggleGroupItem value="project-branches" disabled={!repoId || !canShowBranches}>
        {t('auto.components.projectViews.branches', 'Branches')}
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
