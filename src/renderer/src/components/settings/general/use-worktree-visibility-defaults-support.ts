import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { useAppStore } from '../../../store/index'

/** Whether the default host can store external-worktree visibility defaults, and per-source ones. */
export function useWorktreeVisibilityDefaultsSupport(target: RuntimeClientTarget): {
  defaultsSupported: boolean
  sourceDefaultsSupported: boolean
} {
  const sourceRuntimeId = useAppStore(
    (state) => state.worktreeVisibilitySourceDefaultsSupportedRuntimeEnvironmentId
  )
  const defaultsRuntimeId = useAppStore(
    (state) => state.worktreeVisibilityDefaultsSupportedRuntimeEnvironmentId
  )
  const defaultsSupported = target.kind === 'local' || target.environmentId === defaultsRuntimeId
  return {
    defaultsSupported,
    sourceDefaultsSupported:
      defaultsSupported && (target.kind === 'local' || target.environmentId === sourceRuntimeId)
  }
}
