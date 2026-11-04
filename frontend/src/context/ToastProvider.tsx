import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import ToastRegion from '../components/ToastRegion'
import { ToastContext } from './toastContext'
import type { ToastMessage, ToastTone } from './toastContext'

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId.current
    nextId.current += 1
    setToasts((current) => [...current.slice(-2), { id, message, tone }])
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}
