import { useTranslate } from '@/i18n/use-translate'
import { AgentSessionSourceHomeInput } from '../../../agent/launch-settings/codex-session-source-home-control'
import { liftAgentPermissionArgs } from '../../../../../../shared/agent-launch/permissions/tui-agent-permission-lift'
import { AgentRowPermissionControl } from '../permissions/AgentRowPermissions'
import {
  AgentCommandOverrideInput,
  AgentDefaultArgsInput,
  AgentDefaultEnvInput
} from '../../../agent/launch-settings/AgentLaunchDefaultsEditor'
import { AgentPermissionMenu } from '../../../agent/launch-settings/AgentPermissionMenu'
import type { AgentCatalogRowProps } from './AgentCatalogRow'
import { acpChatCommandIgnoringTerminal } from '../../../../../../shared/agent-launch/catalog/acp-chat-command-display'

/** An agent's launch editors: its row's expanded panel, and the Settings detail view. */
export function AgentCatalogRowPanel({
  row,
  permissionRef
}: {
  row: AgentCatalogRowProps
  permissionRef: React.Ref<HTMLDivElement>
}): React.JSX.Element {
  const t = useTranslate()
  const {
    agentId,
    label,
    defaultCmd,
    defaultArgs,
    defaultEnv,
    isDetected,
    cmdOverride,
    argsOverride,
    envOverride,
    onSaveOverride,
    onSaveArgs,
    onSaveEnv,
    sessionSourceHome,
    environmentEditor,
    launchChoiceEditor,
    permission,
    permissionChoice,
    chatRuntime,
    opensAs
  } = row
  const chatCommand =
    opensAs?.value === 'chat' ? acpChatCommandIgnoringTerminal(agentId) : undefined
  const chatCommandNote = chatCommand
    ? t(
        'settings.agents.chatCommandTerminalOnly',
        'The Command setting only applies when {{agent}} opens in the CLI. Chats launch {{agent}} with {{command}}.',
        { agent: label, command: chatCommand }
      )
    : undefined
  return (
    <>
      {chatRuntime}
      {!launchChoiceEditor && permissionChoice && (
        <div ref={permissionRef}>
          <AgentPermissionMenu agentId={agentId} label={label} permission={permissionChoice} />
        </div>
      )}
      {permission && (
        <AgentRowPermissionControl
          label={label}
          permission={permission}
          controlRef={permissionRef}
        />
      )}
      {!isDetected && launchChoiceEditor ? (
        <LaunchChoiceEditorSlot render={launchChoiceEditor} anchor={permissionRef} />
      ) : null}
      {!isDetected && (
        <div>
          <AgentCommandOverrideInput
            key={cmdOverride ?? defaultCmd}
            defaultCmd={defaultCmd}
            cmdOverride={cmdOverride}
            onSaveOverride={onSaveOverride}
            note={chatCommandNote}
          />
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t(
              'settings.agents.undetectedCommandHint',
              'If the {{agent}} CLI is installed outside PATH, enter the full path to its executable on this host.',
              { agent: label }
            )}
          </p>
        </div>
      )}
      {isDetected && (
        <div>
          <AgentCommandOverrideInput
            key={cmdOverride ?? defaultCmd}
            defaultCmd={defaultCmd}
            cmdOverride={cmdOverride}
            onSaveOverride={onSaveOverride}
            disabled={chatCommand !== undefined}
            note={chatCommandNote}
          />
          <div className="mt-2">
            {launchChoiceEditor ? (
              <LaunchChoiceEditorSlot render={launchChoiceEditor} anchor={permissionRef} />
            ) : (
              <AgentDefaultArgsInput
                key={agentId}
                defaultArgs={defaultArgs}
                argsOverride={argsOverride}
                onSaveArgs={onSaveArgs}
                choiceChips={
                  permissionChoice?.flag && !permissionChoice.argsSetPermission
                    ? [
                        {
                          key: 'permissionMode',
                          label,
                          flag: permissionChoice.flag,
                          onRemove: (text) => {
                            const lifted = liftAgentPermissionArgs(agentId, text)
                            permissionChoice.onSelect('own')
                            return lifted.choice !== null ? lifted.args : text
                          }
                        }
                      ]
                    : undefined
                }
                note={
                  permissionChoice?.argsSetPermission
                    ? t(
                        'settings.agents.permissionArgsTerminalOnly',
                        'These arguments may control {{agent}}’s terminal permissions, so Coto adds no flag. Chats use the Permissions choice above.',
                        { agent: label }
                      )
                    : undefined
                }
              />
            )}
          </div>
          {environmentEditor ?? (
            <div className="mt-2">
              <AgentDefaultEnvInput
                key={agentId}
                defaultEnv={defaultEnv}
                envOverride={envOverride}
                onSaveEnv={onSaveEnv}
              />
            </div>
          )}
          {sessionSourceHome && (
            <div className="mt-2">
              <AgentSessionSourceHomeInput
                key={`${agentId}:${sessionSourceHome.runtimeLabel}:${sessionSourceHome.value}`}
                runtimeLabel={sessionSourceHome.runtimeLabel}
                value={sessionSourceHome.value}
                onSave={sessionSourceHome.onSave}
              />
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t(
              'auto.components.settings.AgentsPane.f9f127d664',
              'Override the binary path or name, and edit the default launch arguments or environment for this agent.'
            )}
          </p>
        </div>
      )}
    </>
  )
}

/** Renders the choice editor as a component, so the permission anchor is never read during render. */
function LaunchChoiceEditorSlot({
  render,
  anchor
}: {
  render: (permissionControlRef: React.Ref<HTMLDivElement>) => React.ReactNode
  anchor: React.Ref<HTMLDivElement>
}): React.ReactNode {
  return render(anchor)
}
