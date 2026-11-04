type SkeletonProps = {
  className?: string
  label?: string
}

export default function Skeleton({
  className = 'h-4 w-full',
  label,
}: SkeletonProps) {
  return (
    <span
      className={`skeleton-shimmer block rounded-md bg-surface-muted ${className}`}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-label="Loading content"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="mt-4 h-5 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <Skeleton className="mt-5 h-3 w-2/3" />
        </div>
      ))}
    </div>
  )
}
