import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { EventName, EventProps } from '../../shared/telemetry/telemetry-event-classification'

// Keep upstream callers typed without retaining payloads, installing listeners or loading a transport.
export function track<N extends EventName>(_name: N, _props: EventProps<N>): boolean {
  return false
}

export function isTelemetryEnabled(): boolean {
  return false
}

export function telemetrySettings(): GlobalSettings['telemetry'] | undefined {
  return undefined
}
