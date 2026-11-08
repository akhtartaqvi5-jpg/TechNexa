import { buttonClasses } from './buttonStyles'
import { paginationSummary } from '../utils/pagination'

type PaginationProps = {
  page: number
  total: number
  pageSize: number
  onPageChange: (page: number) => void
}

export default function Pagination({
  page,
  total,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (total <= pageSize) {
    return null
  }

  const summary = paginationSummary(page, total, pageSize)

  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-col gap-3 border-t border-border pt-5 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Showing <span className="font-medium text-ink">{summary.start}</span>–
        <span className="font-medium text-ink">{summary.end}</span> of{' '}
        <span className="font-medium text-ink">{total}</span>
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(summary.currentPage - 1)}
          disabled={!summary.hasPrevious}
          className={buttonClasses({
            variant: 'secondary',
            size: 'sm',
          })}
        >
          Previous
        </button>
        <span className="px-2 text-xs text-ink-muted">
          Page {summary.currentPage} of {summary.pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(summary.currentPage + 1)}
          disabled={!summary.hasNext}
          className={buttonClasses({
            variant: 'secondary',
            size: 'sm',
          })}
        >
          Next
        </button>
      </div>
    </nav>
  )
}
