import type {
  EventName,
  EventProps
} from '../../../../shared/telemetry/telemetry-event-classification'

// Preserve the upstream event types without forwarding renderer activity to the host.
export function track<N extends EventName>(_name: N, _props: EventProps<N>): void {}
