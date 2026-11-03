import type { ProcessingStatus } from '../types/documents'

const config: Record<
  ProcessingStatus,
  { label: string; className: string; dot: string }
> = {
  pending: {
    label: 'Text queued',
    className: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
    dot: 'bg-amber-300',
  },
  processing: {
    label: 'Extracting text',
    className: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
    dot: 'bg-cyan-300 animate-pulse',
  },
  completed: {
    label: 'Text ready',
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
    dot: 'bg-emerald-300',
  },
  failed: {
    label: 'Text failed',
    className: 'border-rose-400/30 bg-rose-400/10 text-rose-200',
    dot: 'bg-rose-300',
  },
}

export default function DocumentProcessingBadge({
  status,
}: {
  status: ProcessingStatus | string
}) {
  const item = config[status as ProcessingStatus] ?? config.pending

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${item.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} aria-hidden="true" />
      {item.label}
    </span>
  )
}
