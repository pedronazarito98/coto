/** overlay: the chromeless title strip over a pane; header: the session view's 56px header band. */
export type NativeChatHeaderButtonChrome = 'overlay' | 'header'

export function nativeChatHeaderButtonStyle(chrome: NativeChatHeaderButtonChrome = 'overlay') {
  return chrome === 'header'
    ? ({ variant: 'ghost-muted', size: 'icon-toolbar', iconClassName: 'size-4' } as const)
    : ({ variant: 'pane-title', size: 'icon-xs', iconClassName: 'size-3' } as const)
}
