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
    <article className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-cyan-400/40 hover:bg-white/[0.05]">
      <div className="card-glow pointer-events-none absolute inset-x-0 top-0 h-24 opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="relative flex items-start justify-between gap-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-cyan-300">
          <Icon name={icon} />
        </span>
        {tag && (
          <span className="rounded-full border border-white/10 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium tracking-wide text-slate-400 uppercase">
            {tag}
          </span>
        )}
      </div>

      <h3 className="relative mt-5 text-base font-semibold text-white">
        {title}
      </h3>
      <p className="relative mt-2 text-sm leading-6 text-slate-400">
        {description}
      </p>
    </article>
  )
}
