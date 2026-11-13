import { useContext } from 'react'
import { DemoModeContext } from '../context/demoModeContext'

export function useDemoMode() {
  const context = useContext(DemoModeContext)

  if (context === null) {
    throw new Error('useDemoMode must be used inside a DemoModeProvider.')
  }

  return context
}
