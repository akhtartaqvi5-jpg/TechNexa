import { createContext } from 'react'
import type { RuntimeConfig } from '../types/runtimeConfig'

export type DemoModeContextValue = {
  demoMode: boolean
  config: RuntimeConfig | null
  loading: boolean
  error: string | null
  uploadsEnabled: boolean
  accountsEnabled: boolean
  processingEnabled: boolean
  guestDownloadsEnabled: boolean
}

export const DemoModeContext = createContext<DemoModeContextValue | null>(null)
