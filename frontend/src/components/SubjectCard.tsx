import { Link } from 'react-router-dom'
import { Icon } from './Icons'
import Skeleton from './Skeleton'
import type { Subject } from '../types/catalogue'

const cardClasses =
  'group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised motion-reduce:transform-none motion-reduce:transition-none'

export function SubjectCard({ subject }: { subject: Subject }) {
  return (
    <Link to={`/subjects/${subject.id}`} className={cardClasses}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/15 bg-brand-soft text-brand-strong">
          <Icon name="book" className="h-4.5 w-4.5" />
        </span>
        <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-muted">
          {subject.code}
        </span>
      </div>

      <h2 className="mt-4 text-base leading-snug font-semibold text-ink">
        {subject.name}
      </h2>
      <p className="mt-1.5 text-sm text-ink-muted">
        {subject.branch.name} · Semester {subject.semester.number}
      </p>

      <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-medium text-brand-strong">
        View subject
        <Icon
          name="arrow"
          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
        />
      </span>
    </Link>
  )
}

export function SubjectGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      role="status"
      aria-label="Loading subjects"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-5 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/2" />
          <Skeleton className="mt-5 h-4 w-24" />
        </div>
      ))}
    </div>
  )
}
