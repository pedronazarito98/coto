import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { TelemetryConsentState } from '../../shared/telemetry/telemetry-consent-types'
import { shiftDay } from '../usage/reporting/range-query/usage-calendar-range'

export function resolveConsent(
  _settings: Pick<GlobalSettings, 'telemetry'>
): TelemetryConsentState {
  return { effective: 'disabled', reason: 'orca_disabled' }
}

/** Days up to the one sharing last turned back on may hold activity from while it was off; they are never sent.
 *  Day strings may be local or UTC and zones can change, so one day of margin covers the shift. */
export function isBeforeSharingResumed(
  telemetry: GlobalSettings['telemetry'] | undefined,
  day: string
): boolean {
  const resumedDay = telemetry?.sharingResumedDay
  return resumedDay !== undefined && day <= shiftDay(resumedDay, 1)
}
