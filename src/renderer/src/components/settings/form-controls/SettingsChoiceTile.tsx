import type { JSX, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { cn } from '@/lib/class-names'

/** A radio option shown as a card: a preview of the choice above its name and description. */
export function SettingsChoiceTile({
  name,
  checked,
  pending,
  disabled = false,
  previewClassName,
  title,
  description,
  preview,
  onSelect,
  selectOnClick = false
}: {
  name: string
  checked: boolean
  pending: boolean
  /** An option this host can't take, such as Terminal without the agent's CLI. */
  disabled?: boolean
  /** The preview's height; the default fits the full surface mockups. */
  previewClassName?: string
  title: string
  description: string
  preview: ReactNode
  onSelect: () => void
  /** Saves even the checked tile, so a server's untouched default can be confirmed as a choice. */
  selectOnClick?: boolean
}): JSX.Element {
  return (
    <label
      className={cn(
        'block min-w-0 cursor-pointer rounded-xl border p-2.5 pb-3.5 transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-ring',
        pending && 'cursor-wait opacity-60',
        disabled && 'cursor-not-allowed opacity-50',
        checked
          ? 'border-foreground bg-card shadow-[0_0_0_1px_var(--foreground),0_4px_14px_rgb(0_0_0/0.08)]'
          : 'group border-foreground/15 bg-card/60 hover:border-foreground/40 hover:bg-card'
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={pending || disabled}
        onChange={selectOnClick ? () => {} : onSelect}
        onClick={selectOnClick ? onSelect : undefined}
        className="sr-only"
      />
      <div aria-hidden className={cn('h-[292px] rounded-lg bg-muted/70 p-3', previewClassName)}>
        {preview}
      </div>
      <div className="mt-3 flex items-center gap-2 px-1">
        <span
          className={cn(
            'flex size-[18px] shrink-0 items-center justify-center rounded-full border',
            checked
              ? 'border-foreground bg-foreground text-background'
              : 'border-foreground/30 group-hover:border-foreground'
          )}
        >
          {pending ? (
            <LoadingSpinner className="size-3" />
          ) : checked ? (
            <Check className="size-3" strokeWidth={3} />
          ) : null}
        </span>
        <span className="text-[15px] font-semibold">{title}</span>
      </div>
      <p className="mt-0.5 pr-1 pl-[34px] text-[12.5px] leading-[18px] text-muted-foreground">
        {description}
      </p>
    </label>
  )
}
