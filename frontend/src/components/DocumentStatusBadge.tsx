import type { DocumentStatus } from '../types/documents'

const statusConfig: Record<
  DocumentStatus,
  { label: string; className: string; dot: string }
> = {
  pending: {
    label: 'Pending Review',
    className: 'border-amber-400/30 bg-amber-400/10 text-amber-200',
    dot: 'bg-amber-300',
  },
  approved: {
    label: 'Approved',
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
    dot: 'bg-emerald-300',
  },
  rejected: {
    label: 'Rejected',
    className: 'border-rose-400/30 bg-rose-400/10 text-rose-200',
    dot: 'bg-rose-300',
  },
  removed: {
    label: 'Removed',
    className: 'border-slate-400/30 bg-slate-400/10 text-slate-300',
    dot: 'bg-slate-300',
  },
}

export default function DocumentStatusBadge({
  status,
}: {
  status: DocumentStatus | string
}) {
  const config =
    statusConfig[status as DocumentStatus] ?? statusConfig.pending

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${config.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  )
}
