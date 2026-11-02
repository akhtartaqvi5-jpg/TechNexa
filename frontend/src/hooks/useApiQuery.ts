import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage, isAbortError } from '../utils/apiError'

type ApiQueryState<T> = {
  data: T | null
  error: string | null
  loading: boolean
}

/**
 * Run an abortable API request and expose loading, error, data, and retry.
 *
 * ``deps`` must describe every value the loader closes over. Callers that
 * change filters or route parameters should key the component (or an inner
 * results component) so a fresh request starts with a clean loading state.
 */
export function useApiQuery<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
) {
  const [state, setState] = useState<ApiQueryState<T>>({
    data: null,
    error: null,
    loading: true,
  })
  const [requestKey, setRequestKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    loader(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: null, loading: false })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) {
          setState({ data: null, error: getErrorMessage(error), loading: false })
        }
      })

    return () => controller.abort()
    // The loader is intentionally omitted: deps describe its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, requestKey])

  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: null }))
    setRequestKey((key) => key + 1)
  }, [])

  return { ...state, reload }
}
