import type { EventProps } from '../../shared/telemetry/telemetry-event-classification'
import type { RuntimeHostStatusSnapshot as Snap } from '../../shared/remote-runtime/host-status/runtime-host-status'
import type { OrcadManagedDeployResult } from '../../shared/remote-runtime/orcad-lifecycle/orcad-managed-runtime'
import {
  classifyManagedUpdateDeferral,
  type RemoteOutcomeCounterKey as Key,
  type RemoteOutcomeHostCounterKey as HostKey
} from '../../shared/telemetry/schemas/telemetry-remote-outcomes-event-schemas'

const BLOCKED = new Map<string, HostKey>([
  ['access-revoked', 'host_access_revoked'],
  ['server-replaced', 'host_server_replaced'],
  ['incompatible', 'host_incompatible']
])

// Keep upstream callers typed without counting outcomes.
export function recordRemoteOutcome(_key: Key): boolean {
  return false
}

export function observeManagedUpdatePromise<T extends OrcadManagedDeployResult>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  emit: (p: EventProps<'remote_server_update_result'>) => void
): Promise<T> {
  return promise.then(
    (r) => {
      const def = r.outcome === 'deferred'
      const result = def ? 'deferred' : r.outcome === 'already-current' ? 'current' : 'ok'
      const reason = def ? classifyManagedUpdateDeferral(r.code) : 'none'
      try {
        emit({ source: 'ssh_managed', result, reason })
      } catch {}
      return r
    },
    (e: unknown) => {
      try {
        if (!signal?.aborted && !(e instanceof Error && e.name === 'AbortError')) {
          emit({ source: 'ssh_managed', result: 'failed', reason: 'managed_update_failed' })
        }
      } catch {}
      throw e
    }
  )
}

export function createHostRecoveryTracker(record: (key: HostKey) => void = recordRemoteOutcome) {
  let ready = false,
    lastT: Snap['transport'] = 'unknown',
    pending: { at: number; dropped: boolean } | null = null
  const settle = (key: HostKey | undefined, nextReady: boolean) =>
    void ((pending = null), (ready = nextReady), key && record(key))
  return (s: Snap) => {
    const lost = lastT === 'ready' && s.transport !== 'ready'
    lastT = s.transport
    if (s.retired) {
      return settle(undefined, false)
    }
    if (!pending) {
      if (lost && ready) {
        pending = { at: s.checkedAt, dropped: s.verification !== 'verified' }
      } else if (s.verification === 'verified' && s.transport === 'ready') {
        settle(undefined, true)
      } else if (s.verification === 'blocked') {
        ready = false
      }
      return
    }
    const v = s.verification
    if (v === 'blocked') {
      settle(BLOCKED.get(s.blockedReason ?? ''), false)
    } else if (v === 'verified' && (s.checkedAt > pending.at || pending.dropped)) {
      settle('host_ok', s.transport === 'ready')
    } else if (v === 'unavailable' && s.checkedAt > pending.at) {
      const key = s.transport === 'ready' ? 'host_status_unavailable' : 'host_transport_down'
      settle(key, false)
    } else {
      pending.dropped = true
    }
  }
}
