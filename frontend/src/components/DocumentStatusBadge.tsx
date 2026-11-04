import Badge from './Badge'
import type { BadgeTone } from './Badge'
import type { DocumentStatus } from '../types/documents'

const statusConfig: Record<
  DocumentStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'Pending review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  removed: { label: 'Removed', tone: 'neutral' },
}

export default function DocumentStatusBadge({
  status,
}: {
  status: DocumentStatus | string
}) {
  const config = statusConfig[status as DocumentStatus] ?? statusConfig.pending

  return (
    <Badge tone={config.tone} dot>
      {config.label}
    </Badge>
  )
}
