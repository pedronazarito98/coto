import type { OrcaRuntimeRpcServer } from '../runtime/rpc/server/runtime-rpc'
import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'

const LAZY_RUNTIME_PAIRING_CHANNELS = [
  'runtimePairing:listNetworkInterfaces',
  'runtimePairing:getPairingUrl',
  'runtimePairing:listAccessGrants',
  'runtimePairing:revokeAccess'
] as const

export function registerLazyRuntimePairingHandlers(rpcServer: OrcaRuntimeRpcServer): void {
  registerLazyIpcHandleGroup(LAZY_RUNTIME_PAIRING_CHANNELS, async (ipc) => {
    const { registerRuntimePairingHandlers } = await import('./runtime-pairing')
    registerRuntimePairingHandlers(rpcServer, {}, ipc)
  })
}
