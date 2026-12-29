// Reuse confirmed running distros, otherwise share one probe when user distros exist.
import { join } from 'node:path'
import {
  getRepoExecutionHostId,
  parseExecutionHostId
} from '../../shared/execution-host/execution-host'
import { listEnvironments } from '../../shared/remote-runtime/host-store/runtime-environment-store'
import { isWslHostRuntimeEnvironment } from '../../shared/remote-runtime/host-catalog/runtime-environments'
import { resolveLocalWorkspaceRuntime } from '../workspaces/execution-host/local-project-runtime-resolution'
import { getCachedWslAvailability } from '../wsl/discovery/wsl-availability'
import { noWslForMappedDrives } from '../wsl/filesystem/wsl-mapped-drive-verification'
import { getCachedWslDistros } from '../wsl/discovery/distro-catalog'
import { listConfirmedRunningWslDistros } from '../wsl/discovery/wsl-background-distro-gate'
import { filterUserWslDistros } from '../wsl/discovery/wsl-distro-list-output'
import { peekConfirmedRunningWslDistros } from '../wsl/discovery/wsl-running-distro-cache'
import { loadWindowsNativeRegistry, WINDOWS_REG_SZ } from '../windows/windows-native-registry'
import { readWslDistroRegistrations } from '../wsl/discovery/wsl-distro-registry-id'
import { listWslHostDistros } from '../wsl/host-lifecycle/wsl-host-distro-list'
import {
  wslHostsAppliedMovedProjects,
  wslHostsAppliedPolicyState,
  wslHostsGateOpen,
  wslHostsGateState
} from '../wsl/host-lifecycle/wsl-host-gate'
import { isForeignLink, readWorktreeLinks } from '../git/worktrees/removal/worktree-prune-guard'
import { currentWslMoveOrchestrator } from '../ipc/wsl/wsl-move-orchestrator-start'
import { wslMoveAutoMoveState } from './wsl-move-auto-move-state'
import { isWslHostsSettingOn } from '#shared/remote-runtime/wsl-hosts/wsl-hosts-setting'
import { wslBridgeHoldReasons } from '../wsl/host-lifecycle/wsl-host-setup-failures'
import {
  wslBridgeOfflineState,
  wslBridgeStaysOnReason
} from '../wsl/host-lifecycle/wsl-bridge-offline-rollout'
import {
  classifyLocalWslProject,
  isOnUnknownDrive,
  type WslUsageSnapshotInput
} from './wsl-usage-snapshot'
import { wasProfileServedByOrcaServe } from '../wsl/host-lifecycle/orca-serve-profile-marker'
import { collectWslProjects, type WslUsageStore } from './wsl-usage-projects'
import { wasDefaultWslCliUsedLately } from '../git/command-runner/hosted-cli/default-wsl-cli-use'
import {
  countUnmovableBridgeProjects,
  isFloatingFolderInDistro
} from './wsl-usage-unmovable-projects'
import { gatherWslUsageMoveState } from './wsl-usage-move-state'
import { countDistrosWithUnprovenLegacyAuth } from '../codex-accounts/legacy-wsl-auth-drain/legacy-wsl-auth-free-distros'
import { legacyWslAuthDrainOutcomeCounts } from '../codex-accounts/legacy-wsl-auth-drain/legacy-wsl-auth-drain-outcomes'

const WSL_MSI_KEY = 'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Lxss\\MSI'

/** The WSL package version the MSI installer records; null for inbox/Store WSL or no addon. */
function readWslPackageVersion(): string | null {
  try {
    const registry = loadWindowsNativeRegistry()
    const entry = Object.entries(registry.getRegistryKey(registry.HK.LM, WSL_MSI_KEY) ?? {}).find(
      ([name]) => name.toLowerCase() === 'version'
    )?.[1]
    return entry?.type === WINDOWS_REG_SZ && typeof entry.value === 'string' ? entry.value : null
  } catch {
    return null
  }
}

/**
 * Windows-drive WSL git repos with a linked worktree whose link is a Linux path (WSL Git made it).
 * File reads only, one folder per such repo; no Git is spawned, so a repo whose `.git` is a file
 * (bare, itself a linked worktree, or unreadable) reads as having none.
 */
export async function countWindowsDriveReposWithWslWorktrees(
  store: WslUsageStore
): Promise<number> {
  let total = 0
  for (const repo of store.getRepos()) {
    const host = parseExecutionHostId(getRepoExecutionHostId(repo))
    if (host && host.kind !== 'local') {
      continue
    }
    const project = classifyLocalWslProject(
      repo,
      { repoId: repo.id },
      resolveLocalWorkspaceRuntime(store, repo, repo.path)
    )
    if (project?.location !== 'windows_drive' || project.kind !== 'git') {
      continue
    }
    // Even this read can start a distro behind the drive; the project counts as on an unknown drive.
    if (!noWslForMappedDrives() && isOnUnknownDrive(repo.path)) {
      continue
    }
    const links = await readWorktreeLinks(join(repo.path, '.git', 'worktrees')).catch(() => [])
    // As Windows Git would read it: a POSIX link, not a `//server/share` one.
    if (links.some(({ link }) => isForeignLink(link, false))) {
      total += 1
    }
  }
  return total
}

async function readWslHostDistros(userDataPath: string): Promise<Map<string, string>> {
  try {
    return new Map(
      (await listEnvironments(userDataPath))
        .filter(isWslHostRuntimeEnvironment)
        .map((environment) => [environment.id, environment.orcadDeployment.distro])
    )
  } catch {
    return new Map()
  }
}

/**
 * Reuse a confirmed running list; otherwise one shared probe, and none when no user distro exists
 * or no Orca project uses WSL: telemetry alone shouldn't run `wsl.exe` (#28167). Null: not probed.
 */
export async function listRunningDistrosForSnapshot(
  registrations: readonly { distro: string }[] | null,
  hasWslProjects: boolean,
  peek: () => readonly string[] | null = peekConfirmedRunningWslDistros,
  probe: () => Promise<string[]> = listConfirmedRunningWslDistros
): Promise<string[] | null> {
  const cached = peek()
  if (cached) {
    return [...cached]
  }
  const userNames = filterUserWslDistros((registrations ?? []).map(({ distro }) => distro))
  if (userNames.length === 0) {
    return []
  }
  return hasWslProjects ? probe() : null
}

export async function gatherWslUsageSnapshotInput(
  store: WslUsageStore,
  userDataPath: string
): Promise<WslUsageSnapshotInput> {
  const gateOpen = wslHostsGateOpen()
  const registrations = await readWslDistroRegistrations()
  const hostDistros = gateOpen ? await readWslHostDistros(userDataPath) : new Map<string, string>()
  const projects = collectWslProjects(
    store,
    gateOpen,
    () => hostDistros,
    getCachedWslDistros()?.[0] ?? null
  )
  let distrosRunningKnown = true
  const userDistros = await listWslHostDistros({
    readRegistrations: async () => registrations,
    readRunning: async () => {
      // Repo projects alone gate the probe, so counting folder workspaces runs no new `wsl.exe`.
      const running = await listRunningDistrosForSnapshot(
        registrations,
        projects.some((project) => !project.folderWorkspace)
      )
      distrosRunningKnown = running !== null
      return { status: 'confirmed', distros: running ?? [] }
    }
  })
  // An unread sidecar may hide a decline, so its records count only once read.
  const orchestrator = currentWslMoveOrchestrator()
  return {
    registeredDistroCount: registrations?.length ?? null,
    distrosRunningKnown,
    // A confirmed read never yields 'unverifiable'; the snapshot's schema keeps its two states.
    userDistros: userDistros.map(({ name, version, state }) => ({
      distro: name,
      version,
      state: state === 'running' ? 'running' : 'stopped'
    })),
    wslPackageVersion: readWslPackageVersion(),
    wslAvailableCached: getCachedWslAvailability(),
    projects,
    unmovableBridgeProjects: countUnmovableBridgeProjects(store),
    windowsDriveReposWithWslWorktrees: await countWindowsDriveReposWithWslWorktrees(store),
    wslHostsGateOpen: gateOpen,
    wslHostsGateState: wslHostsGateState(),
    wslHostsSettingOn: isWslHostsSettingOn(store.getSettings()),
    wslHostsPolicy: wslHostsAppliedPolicyState(),
    wslHostsMovedProjects: wslHostsAppliedMovedProjects(),
    moveRecords: orchestrator?.choicesLoaded ? orchestrator.list() : null,
    autoMoveState: wslMoveAutoMoveState(store.getSettings().telemetry?.installId),
    bridgeOfflineState: wslBridgeOfflineState(),
    bridgeStaysOnReason: wslBridgeStaysOnReason(),
    bridgeHoldReasons: await wslBridgeHoldReasons(),
    ghFromDefaultDistro: await wasDefaultWslCliUsedLately('gh'),
    glabFromDefaultDistro: await wasDefaultWslCliUsedLately('glab'),
    floatingFolderInDistro: isFloatingFolderInDistro(store),
    servedByOrcaServe: await wasProfileServedByOrcaServe(userDataPath),
    codexAuthDrain: legacyWslAuthDrainOutcomeCounts(),
    unprovenCodexAuth: await countDistrosWithUnprovenLegacyAuth(registrations),
    moveState: await gatherWslUsageMoveState(
      store,
      userDataPath,
      orchestrator?.choicesLoaded ? orchestrator.list() : []
    )
  }
}
