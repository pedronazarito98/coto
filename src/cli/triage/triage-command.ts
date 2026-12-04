import { existsSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnProcess } from '@orca/process-host'
import { prepareTriageFolder } from '../../shared/triage/triage-folder'
import { readOrcaCliVersion } from '../cli-version'
import { RuntimeClientError } from '../runtime/connection/types'
import { tokenizeStartupCommand } from '../../shared/agent-launch/startup/tui-agent-startup-shell'
import { triagePermissionArgs } from '../../shared/triage/triage-agent-permission'

const TRIAGE_AGENTS = ['claude', 'codex'] as const
type TriageAgent = (typeof TRIAGE_AGENTS)[number]

export type TriageCommandOptions = {
  agent: TriageAgent
  model: string | null
}

export function parseTriageArguments(argv: readonly string[]): TriageCommandOptions {
  let agent: TriageAgent = 'claude'
  let model: string | null = null
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    const [name, inlineValue] = arg.startsWith('--') ? arg.slice(2).split(/=(.*)/s, 2) : [arg]
    if (name !== 'agent' && name !== 'model') {
      throw new RuntimeClientError('invalid_argument', `Unknown argument for triage: ${arg}`)
    }
    const value = inlineValue ?? argv[++index]
    if (!value || value.startsWith('--')) {
      throw new RuntimeClientError('invalid_argument', `--${name} needs a value.`)
    }
    if (name === 'model') {
      model = value
      continue
    }
    if (!isTriageAgent(value)) {
      throw new RuntimeClientError(
        'invalid_argument',
        `Unsupported agent "${value}". Use one of: ${TRIAGE_AGENTS.join(', ')}.`
      )
    }
    agent = value
  }
  return { agent, model }
}

function platformAppDataRoot(): string | null {
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support')
  }
  if (process.platform === 'win32') {
    return process.env.APPDATA ?? null
  }
  return process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
}

function isTriageAgent(value: string): value is TriageAgent {
  return TRIAGE_AGENTS.some((agent) => agent === value)
}

function cotoUserDataCandidates(): string[] {
  const root = platformAppDataRoot()
  const candidates = [
    process.env.ORCA_USER_DATA_PATH,
    // Linux paths are case-sensitive; Electron names the folder after the app.
    ...(root ? ['coto', 'Coto', 'orca'].map((name) => join(root, name)) : [])
  ]
  return candidates.filter((candidate): candidate is string => !!candidate && existsSync(candidate))
}

/** Explicit asking-mode flags, so an agent config that auto-approves cannot apply here. */
function triageAgentArgs(agent: TriageAgent): string[] {
  const parsed = tokenizeStartupCommand(triagePermissionArgs(agent), 'posix')
  return parsed.ok ? parsed.tokens : []
}

export async function runTriageCommand(argv: readonly string[]): Promise<void> {
  const options = parseTriageArguments(argv)
  // Coto's data folder, found without the app running.
  const candidates = cotoUserDataCandidates()
  const userDataPath = candidates[0] ?? null
  // Logs follow the app's late-resolved name, which can differ in case from the data folder on Linux.
  const logsPath =
    candidates.map((candidate) => join(candidate, 'logs')).find((logs) => existsSync(logs)) ??
    (userDataPath ? join(userDataPath, 'logs') : '(not found)')
  const folderPath = await prepareTriageFolder({
    // Without a data folder (Coto never started) the playbook still works from a temp folder.
    parentPath: userDataPath ?? join(tmpdir(), 'coto'),
    version: readOrcaCliVersion() ?? 'unknown',
    platform: process.platform,
    userDataPath: userDataPath ?? '(not found: Coto may never have started on this machine)',
    logsPath,
    crashDumpsPath: userDataPath ? join(userDataPath, 'Crashpad') : '(not found)'
  })
  const child = spawnProcess({
    program: options.agent,
    args: [...triageAgentArgs(options.agent), ...(options.model ? ['--model', options.model] : [])],
    cwd: folderPath,
    stdio: 'inherit',
    timeoutMs: null
  })
  // Ctrl+C belongs to the agent's TUI; the CLI waits for the agent to exit on its own.
  const ignoreInterrupt = (): void => {}
  process.on('SIGINT', ignoreInterrupt)
  const exitCode = await new Promise<number>((resolve, reject) => {
    child.once('spawn', () => {
      process.stderr.write(
        `Started ${options.agent} in ${folderPath} with the Coto triage playbook.\n` +
          'Describe the problem to begin. The agent asks before changing anything and never posts issues.\n'
      )
    })
    child.once('error', (error: NodeJS.ErrnoException) => {
      reject(
        new RuntimeClientError(
          'runtime_error',
          error.code === 'ENOENT'
            ? `Could not find "${options.agent}" on PATH. Install it or pick another with --agent.`
            : error.message
        )
      )
    })
    child.once('exit', (code) => resolve(code ?? 1))
  }).finally(() => process.off('SIGINT', ignoreInterrupt))
  process.exitCode = exitCode
}
