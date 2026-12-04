import type { PreloadApi } from '../../../../../preload/api-types'
import { noopUnsubscribe } from '../web-storage'

export function createWebRuntimePairingApi(): Partial<PreloadApi> {
  return {
    runtimePairing: {
      listNetworkInterfaces: () => Promise.resolve({ interfaces: [] }),
      getPairingUrl: () => Promise.resolve({ available: false }),
      listAccessGrants: () => Promise.resolve({ grants: [] }),
      revokeAccess: () => Promise.resolve({ revoked: false }),
      onGrantsChanged: () => noopUnsubscribe
    }
  }
}
