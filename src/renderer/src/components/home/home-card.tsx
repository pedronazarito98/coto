import { cn } from '@/lib/class-names'

/** Lifted card shared by every Home block; tinted variants add their own border and surface. */
export const HOME_CARD_CLASS = 'rounded-xl border border-border bg-card text-card-foreground'

export function HomeSection({
  title,
  count,
  actions,
  children,
  className
}: {
  title: string
  count?: number
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <section aria-label={title} className={cn('flex flex-col gap-2.5', className)}>
      <div className="flex min-h-7 items-center gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {typeof count === 'number' ? (
          <span className="text-[13px] text-muted-foreground tabular-nums">{count}</span>
        ) : null}
        {actions ? <div className="ml-auto flex items-center gap-1">{actions}</div> : null}
      </div>
      {children}
    </section>
  )
}

/** Right-column card: a 40px title row, then its body. */
export function HomeRailCard({
  title,
  extra,
  children
}: {
  title: string
  extra?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section aria-label={title} className={cn(HOME_CARD_CLASS, 'overflow-hidden')}>
      <div className="flex h-10 items-center gap-2 px-3.5 text-sm font-medium">
        <h2 className="min-w-0 truncate">{title}</h2>
        {extra ? (
          <div className="ml-auto flex shrink-0 items-center gap-1.5 text-[13px] font-normal text-muted-foreground">
            {extra}
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 px-3.5 pb-3">{children}</div>
    </section>
  )
}

export function HomeEmptyNote({
  children,
  action
}: {
  children: React.ReactNode
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground'
      )}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  )
}
