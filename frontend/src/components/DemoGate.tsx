import type { ReactNode } from 'react'
import { useDemoMode } from '../hooks/useDemoMode'
import DemoUnavailablePage from '../pages/DemoUnavailablePage'

type DemoGateProps = {
  feature: string
  children: ReactNode
}

/**
 * Render a clear unavailable page instead of an account, upload, or admin
 * screen while demo mode is active.
 *
 * The backend independently rejects these operations, so this component is a
 * presentation layer rather than an access-control boundary.
 */
export default function DemoGate({ feature, children }: DemoGateProps) {
  const { demoMode } = useDemoMode()

  if (demoMode) {
    return <DemoUnavailablePage feature={feature} />
  }

  return <>{children}</>
}
