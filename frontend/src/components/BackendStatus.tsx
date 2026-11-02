import type { BackendStatus } from '../hooks/useBackendHealth'
import { useBackendHealth } from '../hooks/useBackendHealth'

const statusConfig: Record<
  BackendStatus,
  { label: string; dot: string; text: string }
> = {
  checking: {
    label: 'Checking…',
    dot: 'bg-amber-400',
    text: 'text-amber-300',
  },
  connected: {
    label: 'Connected',
    dot: 'bg-emerald-400',
    text: 'text-emerald-300',
  },
  unavailable: {
    label: 'Unavailable',
    dot: 'bg-rose-400',
    text: 'text-rose-300',
  },
}

export default function BackendStatus() {
  const { status, retry } = useBackendHealth()
  const config = statusConfig[status]

  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${config.dot} ${
            status === 'checking' ? 'animate-pulse' : ''
          }`}
          aria-hidden="true"
        />
        <span className="text-xs text-slate-400">Backend API</span>
      </div>

      <div className="flex items-center gap-2">
        <span
          className={`text-xs font-medium ${config.text}`}
          role="status"
          aria-live="polite"
        >
          {config.label}
        </span>
        {status === 'unavailable' && (
          <button
            type="button"
            onClick={retry}
            className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-slate-300 transition-colors hover:border-white/30 hover:text-white"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  )
}
