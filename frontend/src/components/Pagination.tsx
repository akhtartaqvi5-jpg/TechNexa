import { buttonClasses } from './buttonStyles'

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

  const pages = Math.max(1, Math.ceil(total / pageSize))
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-col gap-3 border-t border-border pt-5 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Showing <span className="font-medium text-ink">{start}</span>–
        <span className="font-medium text-ink">{end}</span> of{' '}
        <span className="font-medium text-ink">{total}</span>
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className={buttonClasses({
            variant: 'secondary',
            size: 'sm',
          })}
        >
          Previous
        </button>
        <span className="px-2 text-xs text-ink-muted">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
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
