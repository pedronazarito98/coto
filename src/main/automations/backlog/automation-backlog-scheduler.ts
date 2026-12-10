import type { Store } from '../../persistence/loading-store/store'
import type { AutomationService } from '../automation-service'
import type { RateLimitState } from '../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { TuiAgent } from '../../../shared/agent-launch/catalog/tui-agent'
import { isFinalAutomationRunStatus } from '../../../shared/automations/history/automation-run'
import {
  AUTOMATION_BACKLOG_CREATION_KEY_PREFIX,
  automationBacklogItemTitle,
  nextQueuedBacklogItems,
  normalizeAutomationBacklogSettings,
  type AutomationBacklogItem,
  type AutomationBacklogSettings
} from '../../../shared/automations/backlog/automation-backlog-types'
import {
  decideAutomationBacklogPull,
  type AutomationBacklogPullDecision
} from '../../../shared/automations/backlog/automation-backlog-pull-decision'
import { AutomationBacklogStore } from './automation-backlog-store'
import {
  automationBacklogRunPrompt,
  automationBacklogRunPullRequestUrl
} from './automation-backlog-run-prompt'

/** A cron that never matters: the automation only runs through runNow. */
const NEVER_SCHEDULED = '0 0 1 1 *'

type Deps = {
  store: Store
  automations: AutomationService
  readRateLimits: () => Promise<RateLimitState | null>
  backlog: AutomationBacklogStore
}

export type AutomationBacklogStatus = {
  items: AutomationBacklogItem[]
  settings: AutomationBacklogSettings
  lastDecision: AutomationBacklogPullDecision | null
}

function providerLimits(state: RateLimitState | null, agent: TuiAgent) {
  if (!state) {
    return null
  }
  if (agent === 'claude' || agent === 'claude-agent-teams') {
    return state.claude
  }
  return agent === 'codex' ? state.codex : null
}

/** Pulls backlog items into automation runs while leftover quota would otherwise be lost. */
export class AutomationBacklogScheduler {
  private started = false
  private ticking = false
  private lastDecision: AutomationBacklogPullDecision | null = null

  constructor(private readonly deps: Deps) {}

  get backlog(): AutomationBacklogStore {
    return this.deps.backlog
  }

  /** Rides the automation scheduler's tick, after whatever already runs on it. */
  start(): void {
    if (this.started) {
      return
    }
    this.started = true
    const earlier = this.deps.automations.onTick
    this.deps.automations.onTick = () => {
      earlier?.()
      if (this.started) {
        void this.tick()
      }
    }
    void this.tick()
  }

  stop(): Promise<void> {
    this.started = false
    return this.deps.backlog.close()
  }

  status(): AutomationBacklogStatus {
    this.settleFinishedRuns()
    return {
      items: this.deps.backlog.list(),
      settings: this.settings(),
      lastDecision: this.lastDecision
    }
  }

  async tick(now = Date.now()): Promise<void> {
    if (this.ticking) {
      return
    }
    this.ticking = true
    try {
      this.settleFinishedRuns()
      const settings = this.settings()
      const items = this.deps.backlog.list()
      const date = new Date(now)
      const decision = decideAutomationBacklogPull({
        settings,
        now,
        localMinutes: date.getHours() * 60 + date.getMinutes(),
        limits: settings.enabled
          ? providerLimits(await this.deps.readRateLimits(), settings.agentId)
          : null,
        running: items.filter((item) => item.status === 'running').length,
        queued: items.filter((item) => item.status === 'queued').length
      })
      this.lastDecision = decision
      for (const item of nextQueuedBacklogItems(items, decision.pull)) {
        await this.startItem(item, settings)
      }
    } catch (error) {
      console.error('[automation-backlog] tick failed', error)
    } finally {
      this.ticking = false
    }
  }

  private settings(): AutomationBacklogSettings {
    return normalizeAutomationBacklogSettings(this.deps.store.getSettings().automationBacklog)
  }

  private async startItem(
    item: AutomationBacklogItem,
    settings: AutomationBacklogSettings
  ): Promise<void> {
    const { store, automations, backlog } = this.deps
    try {
      const repo = store.getRepo(item.repoId)
      if (!repo) {
        throw new Error('The project of this item is no longer in Coto.')
      }
      const automation = store.createAutomation(
        {
          // Per attempt: a requeued item runs with the settings of now, not its last attempt.
          creationKey: `${AUTOMATION_BACKLOG_CREATION_KEY_PREFIX}${item.id}:${Date.now()}`,
          name: `Backlog: ${automationBacklogItemTitle(item)}`,
          prompt: automationBacklogRunPrompt(item.prompt),
          agentId: settings.agentId,
          launchSetupPatch: {
            choices: {
              ...(settings.model ? { model: settings.model } : {}),
              ...(settings.permissionMode === 'auto' ? { permissionMode: 'auto' } : {})
            }
          },
          projectId: repo.id,
          workspaceMode: 'new_per_run',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          rrule: NEVER_SCHEDULED,
          dtstart: Date.now(),
          enabled: false
        },
        { resolvedRepo: repo }
      )
      const run = await automations.runNow(automation.id)
      backlog.update(item.id, {
        status: 'running',
        automationId: automation.id,
        runId: run.id,
        startedAt: Date.now()
      })
    } catch (error) {
      backlog.update(item.id, {
        status: 'failed',
        finishedAt: Date.now(),
        error: error instanceof Error ? error.message : String(error)
      })
    }
  }

  /** A running item takes the outcome of its automation run once that run is final. */
  private settleFinishedRuns(): void {
    const { store, backlog } = this.deps
    for (const item of backlog.list()) {
      if (item.status !== 'running' || !item.automationId || !item.runId) {
        continue
      }
      const run = store.listAutomationRuns(item.automationId).find((r) => r.id === item.runId)
      if (run && !isFinalAutomationRunStatus(run.status)) {
        continue
      }
      const prUrl = run ? automationBacklogRunPullRequestUrl(run) : null
      backlog.update(item.id, {
        status: run?.status === 'completed' ? 'done' : 'failed',
        finishedAt: Date.now(),
        ...(prUrl ? { prUrl } : {}),
        ...(run?.status === 'completed'
          ? {}
          : { error: run?.error ?? 'The run is no longer in the automation history.' })
      })
    }
  }
}

let active: AutomationBacklogScheduler | null = null

export async function startAutomationBacklog(
  deps: Omit<Deps, 'backlog'> & { userDataPath: string }
): Promise<AutomationBacklogScheduler> {
  const backlog = await AutomationBacklogStore.open(deps.userDataPath)
  void active?.stop()
  active = new AutomationBacklogScheduler({ ...deps, backlog })
  active.start()
  return active
}

/** Resolves once the backlog's last state is on disk. */
export function stopAutomationBacklog(): Promise<void> {
  const stopping = active?.stop() ?? Promise.resolve()
  active = null
  return stopping.catch((error: unknown) => {
    console.error('[automation-backlog] could not save the backlog on quit', error)
  })
}

/** The desktop's backlog; null on a host that does not run one. */
export function automationBacklog(): AutomationBacklogScheduler | null {
  return active
}
