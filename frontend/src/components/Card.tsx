import type { HTMLAttributes } from 'react'

export const cardClasses =
  'rounded-2xl border border-border bg-surface shadow-card'

export default function Card({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`${cardClasses} ${className}`} {...props} />
}
