import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { TRIAGE_DRAFT_PROMPT } from '../../../../shared/triage/triage-playbook'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import {
  agentCommandSetsPermission,
  triagePermissionChoice,
  withoutAgentPermissionArgs
} from '../../../../shared/triage/triage-agent-permission'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'

function notifyTriageFailure(description?: string): void {
  toast.error(
    translate('auto.components.cmd.j.triage.failed', 'Could not start issue triage'),
    description ? { description } : undefined
  )
}

/** Opens the app-data triage folder as a local folder project and leaves the playbook prompt as an unsent draft. */
export async function launchTriageAgent(agent: TuiAgent): Promise<void> {
  try {
    const settings = useAppStore.getState().settings
    if (agentCommandSetsPermission(agent, settings?.agentCmdOverrides?.[agent])) {
      notifyTriageFailure(
        translate(
          'auto.components.cmd.j.triage.commandAutoApproves',
          'Your custom {{agent}} command turns off approvals. Remove that flag in Settings to triage with this agent.',
          { agent: getAgentLabel(agent) }
        )
      )
      return
    }
    // Coto's own logs live on this machine, so triage always runs locally.
    const folderPath = await window.api.app.prepareTriageFolder()
    const repo = await useAppStore.getState().addRepoPath(folderPath, 'folder', {
      runtimeEnvironmentId: null,
      displayName: 'Coto Triage'
    })
    if (!repo) {
      return
    }
    // A user may hide the triage project between runs; the new agent must be visible.
    if (useAppStore.getState().repos.find((candidate) => candidate.id === repo.id)?.hiddenAt) {
      await useAppStore
        .getState()
        .updateRepo(repo.id, { hiddenAt: null }, { hostId: LOCAL_EXECUTION_HOST_ID })
    }
    await useAppStore
      .getState()
      .fetchWorktrees(repo.id, { executionHostId: LOCAL_EXECUTION_HOST_ID })
    const worktree = selectWorktreesByRepo(useAppStore.getState())[repo.id]?.find(
      (candidate) => candidate.hostId === LOCAL_EXECUTION_HOST_ID
    )
    if (!worktree) {
      notifyTriageFailure()
      return
    }
    activateAndRevealWorktree(worktree.id, {
      sidebarRevealBehavior: 'auto',
      executionHostId: LOCAL_EXECUTION_HOST_ID
    })
    // For this launch only: the saved permission (even full access) yields to the agent's asking mode.
    const savedArgs = settings?.agentDefaultArgs?.[agent]
    launchAgentInNewTabWithOutcome({
      requestId: createNonSecureContextUuid(),
      agent,
      worktreeId: worktree.id,
      sessionOptions: { permissionMode: triagePermissionChoice(agent) },
      ...(savedArgs?.trim() ? { agentArgs: withoutAgentPermissionArgs(agent, savedArgs) } : {}),
      prompt: TRIAGE_DRAFT_PROMPT,
      promptDelivery: 'draft',
      launchSource: 'command_palette'
    })
  } catch (error) {
    notifyTriageFailure(error instanceof Error ? error.message : String(error))
  }
}
