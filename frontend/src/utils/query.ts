/** Helpers shared by the API service modules. */

export type QueryValue = string | number | undefined | null

/**
 * Build a query string, omitting empty values.
 *
 * Returns an empty string when no parameter is present, so callers can append
 * the result directly to a path.
 */
export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }

  const query = search.toString()
  return query ? `?${query}` : ''
}
