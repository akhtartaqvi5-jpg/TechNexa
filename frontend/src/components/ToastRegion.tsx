import { useEffect } from 'react'
import { Icon } from './Icons'
import type { IconName } from './Icons'
import type { ToastMessage, ToastTone } from '../context/toastContext'

const toneConfig: Record<
  ToastTone,
  { classes: string; icon: IconName }
> = {
  success: {
    classes: 'border-success/30 bg-surface text-ink',
    icon: 'check',
  },
  info: {
    classes: 'border-info/30 bg-surface text-ink',
    icon: 'alert',
  },
  danger: {
    classes: 'border-danger/30 bg-surface text-ink',
    icon: 'alert',
  },
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage
  onDismiss: (id: number) => void
}) {
  const config = toneConfig[toast.tone]

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 5000)
    return () => window.clearTimeout(timer)
  }, [toast.id, onDismiss])

  return (
    <div
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-raised ${config.classes}`}
      role={toast.tone === 'danger' ? 'alert' : 'status'}
    >
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          toast.tone === 'success'
            ? 'bg-success-soft text-success'
            : toast.tone === 'danger'
              ? 'bg-danger-soft text-danger'
              : 'bg-info-soft text-info'
        }`}
        aria-hidden="true"
      >
        <Icon name={config.icon} className="h-3.5 w-3.5" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-6 text-ink">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
        aria-label="Dismiss notification"
      >
        <Icon name="close" className="h-4 w-4" />
      </button>
    </div>
  )
}

export default function ToastRegion({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[]
  onDismiss: (id: number) => void
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:left-auto sm:w-full sm:max-w-sm"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  )
}
