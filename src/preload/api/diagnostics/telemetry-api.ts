import type { BrowserExtensionsBannerAssignmentReply } from '../../../shared/browser/extensions/browser-extensions-banner'
import type { ResourceViewAdmission } from '../../../shared/diagnostics/resource-view-admission'
import type { PerfNoticeSignals } from '../../../shared/diagnostics/perf-notice-signals'
import type { TelemetryConsentState } from '../../../shared/telemetry/telemetry-consent-types'
import type { OpenPerformanceCountInput } from '../../../shared/telemetry/schemas/telemetry-open-performance-schemas'
import type { FrameMainWindowState } from '../../../shared/diagnostics/frame-window-state'
import type { MemorySnapshot } from '../../../shared/diagnostics/process-stats-types'

// Diagnostics IPC payloads; mirror the runtime types in `src/main/observability/{index,bundle}.ts`.
export type DiagnosticsStatusPayload = {
  readonly localFileEnabled: boolean
  readonly bundleEnabled: boolean
  readonly traceFilePath: string
  readonly traceFamilySize: number
  readonly disabledReason?:
    | 'do_not_track'
    | 'orca_telemetry_disabled'
    | 'orca_diagnostics_disabled'
    | 'ci'
}
export type DiagnosticsBundlePayload = {
  readonly bundleSubmissionId: string
  readonly bytes: number
  readonly spanCount: number
}
export type DiagnosticsUploadPayload =
  | {
      readonly ticketId: string
    }
  | {
      readonly canceled: true
    }

export type MemoryApi = {
  getSnapshot: (admission?: ResourceViewAdmission) => Promise<MemorySnapshot | null>
  readPerfNoticeSignals: () => Promise<PerfNoticeSignals | null>
  countHiddenBrowserPages: (hiddenForMs: number) => Promise<number>
  resourceWindowVisible: () => Promise<boolean>
  onResourceWindowVisibility: (callback: (visible: boolean) => void) => () => void
}

export type DiagnosticsApi = {
  getStatus: () => Promise<DiagnosticsStatusPayload>
  collectBundle: (lookbackMinutes?: number) => Promise<DiagnosticsBundlePayload>
  openBundlePreview: (bundleSubmissionId: string) => Promise<void>
  discardBundlePreview: (bundleSubmissionId: string) => Promise<void>
  uploadBundle: (bundleSubmissionId: string) => Promise<DiagnosticsUploadPayload>
  deleteBundle: (ticketId: string) => Promise<void>
  readFrameWindowState: () => Promise<FrameMainWindowState>
}

// Keep older clients compatible without exposing event or consent IPC channels.
export const disabledTelemetryApi = {
  telemetryTrack: (_name: string, _props: Record<string, unknown>): Promise<boolean> =>
    Promise.resolve(false),
  telemetrySetOptIn: (_optedIn: boolean): Promise<void> => Promise.resolve(),
  telemetryGetConsentState: (): Promise<TelemetryConsentState> =>
    Promise.resolve({ effective: 'disabled', reason: 'orca_disabled' }),
  telemetryAssignBrowserExtensionsBanner: (): Promise<BrowserExtensionsBannerAssignmentReply> =>
    Promise.resolve({ status: 'not_enrolled' }),
  telemetryAcknowledgeBanner: (): Promise<void> => Promise.resolve()
}

export type TelemetryApi = typeof disabledTelemetryApi & {
  /** Never provided, so upstream's open counters stay no-ops. */
  telemetryCountOpen?: (count: OpenPerformanceCountInput) => void
}
