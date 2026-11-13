import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { fetchRuntimeConfig } from '../services/runtimeConfigApi'
import type { RuntimeConfig } from '../types/runtimeConfig'
import {
  demoBuildHint,
  featureEnabled,
  resolveDemoMode,
} from '../utils/demoMode'
import { getErrorMessage } from '../utils/apiError'
import { DemoModeContext } from './demoModeContext'

type DemoModeProviderProps = {
  children: ReactNode
}

// A build-time hint keeps the demo UI stable during a cold start. It never
// overrides a successful backend response.
const BUILD_HINT = demoBuildHint(import.meta.env.VITE_DEMO_MODE)

export function DemoModeProvider({ children }: DemoModeProviderProps) {
  const [config, setConfig] = useState<RuntimeConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    fetchRuntimeConfig(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) {
          return
        }
        setConfig(next)
        setError(null)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setError(getErrorMessage(reason))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  const value = useMemo(
    () => ({
      demoMode: resolveDemoMode(config, BUILD_HINT),
      config,
      loading,
      error,
      uploadsEnabled: featureEnabled(config, BUILD_HINT, 'uploads'),
      accountsEnabled: featureEnabled(config, BUILD_HINT, 'accounts'),
      processingEnabled: featureEnabled(config, BUILD_HINT, 'processing'),
      guestDownloadsEnabled: featureEnabled(
        config,
        BUILD_HINT,
        'guestDownloads',
      ),
    }),
    [config, loading, error],
  )

  return (
    <DemoModeContext.Provider value={value}>
      {children}
    </DemoModeContext.Provider>
  )
}
