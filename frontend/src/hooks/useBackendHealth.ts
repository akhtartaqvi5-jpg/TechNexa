import { useCallback, useEffect, useState } from 'react'
import { fetchHealth } from '../services/api'

export type BackendStatus = 'checking' | 'connected' | 'unavailable'

const REQUEST_TIMEOUT_MS = 5000

/**
 * Checks whether the TechNexa backend is reachable.
 * Errors are treated as "unavailable" so the UI never crashes.
 */
export function useBackendHealth() {
  const [status, setStatus] = useState<BackendStatus>('checking')
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => {
    setStatus('checking')
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS,
    )

    fetchHealth(controller.signal)
      .then(() => {
        if (!cancelled) setStatus('connected')
      })
      .catch(() => {
        if (!cancelled) setStatus('unavailable')
      })
      .finally(() => {
        window.clearTimeout(timeoutId)
      })

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [attempt])

  return { status, retry }
}
