import type { IconName } from './Icons'
import { Icon } from './Icons'

type FeatureCardProps = {
  icon: IconName
  title: string
  description: string
  tag?: string
}

export default function FeatureCard({
  icon,
  title,
  description,
  tag,
}: FeatureCardProps) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-card transition-colors hover:border-brand/40">
      <div className="flex items-start justify-between gap-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand/20 bg-brand-soft text-brand-strong">
          <Icon name={icon} />
        </span>
        {tag && (
          <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium tracking-wide text-ink-muted uppercase">
            {tag}
          </span>
        )}
      </div>

      <h3 className="mt-5 text-base font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>
    </article>
  )
}
