/** Settings Coto adds on top of upstream, kept apart so upstream syncs don't grow its files. */
export type CotoGlobalSettings = {
  /** Fast-forward clean default-branch checkouts from upstream; repos may override. */
  autoPullDefaultBranch: boolean
  /** Only toggles the sidebar shortcut to the Home overview page. */
  showHomeButton?: boolean
  /** Only toggles the sidebar shortcut to the Pull requests page. */
  showPullRequestsButton?: boolean
  /** Only toggles the sidebar shortcut to the project agent map. */
  showAgentMapButton?: boolean
}

export const COTO_DEFAULT_GLOBAL_SETTINGS: CotoGlobalSettings = {
  autoPullDefaultBranch: false,
  showHomeButton: true,
  showPullRequestsButton: true,
  showAgentMapButton: true
}
