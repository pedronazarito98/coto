import type { RuntimePairingReach } from '../../../shared/remote-runtime/pairing/runtime-pairing-reach'
import type { RuntimeAccessGrant } from '../../../shared/remote-runtime/host-catalog/runtime-access-grants'

export type RuntimePairingApi = {
  listNetworkInterfaces: () => Promise<{
    interfaces: { name: string; address: string; hasDefaultRoute?: boolean }[]
  }>
  getPairingUrl: (args?: {
    address?: string
    rotate?: boolean
    reach?: RuntimePairingReach
  }) => Promise<
    | {
        available: false
        reason?: 'network_exposure_failed'
        guidance?: string
      }
    | {
        available: true
        pairingUrl: string
        webClientUrl: string | null
        endpoint: string
        deviceId: string
        expiresAt: number | null
      }
  >
  listAccessGrants: () => Promise<{ grants: RuntimeAccessGrant[] }>
  revokeAccess: (args: { deviceId: string }) => Promise<{ revoked: boolean }>
  /** Fires when a runtime grant changes so open lists can refetch. */
  onGrantsChanged: (callback: () => void) => () => void
}
