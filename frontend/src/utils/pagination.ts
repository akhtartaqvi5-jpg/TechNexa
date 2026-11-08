export type PaginationSummary = {
  currentPage: number
  pages: number
  start: number
  end: number
  hasPrevious: boolean
  hasNext: boolean
}

/** Derive safe pagination labels and control state from an API total. */
export function paginationSummary(
  page: number,
  total: number,
  pageSize: number,
): PaginationSummary {
  const safePageSize = Math.max(1, pageSize)
  const pages = Math.max(1, Math.ceil(total / safePageSize))
  const currentPage = Math.min(Math.max(1, page), pages)
  const start = total === 0 ? 0 : (currentPage - 1) * safePageSize + 1
  const end = Math.min(currentPage * safePageSize, total)

  return {
    currentPage,
    pages,
    start,
    end,
    hasPrevious: currentPage > 1,
    hasNext: currentPage < pages,
  }
}
