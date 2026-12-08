import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useAppStore } from '../../../store/index'
import { defaultScopeHost } from '@/runtime/hosts/selection/default-creation-host'

/** Whether the default host can store external-worktree visibility defaults, and per-source ones. */
export function useWorktreeVisibilityDefaultsSupport(settings: GlobalSettings): {
  defaultsSupported: boolean
  sourceDefaultsSupported: boolean
} {
  const sourceRuntimeId = useAppStore(
    (state) => state.worktreeVisibilitySourceDefaultsSupportedRuntimeEnvironmentId
  )
  const defaultsRuntimeId = useAppStore(
    (state) => state.worktreeVisibilityDefaultsSupportedRuntimeEnvironmentId
  )
  const target = defaultScopeHost(settings)
  const defaultsSupported = target.kind === 'local' || target.environmentId === defaultsRuntimeId
  return {
    defaultsSupported,
    sourceDefaultsSupported:
      defaultsSupported && (target.kind === 'local' || target.environmentId === sourceRuntimeId)
  }
}
