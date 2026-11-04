import Badge from './Badge'
import type { BadgeTone } from './Badge'
import type { ProcessingStatus } from '../types/documents'

const config: Record<
  ProcessingStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'Text queued', tone: 'warning' },
  processing: { label: 'Extracting text', tone: 'info' },
  completed: { label: 'Text ready', tone: 'success' },
  failed: { label: 'Text failed', tone: 'danger' },
}

export default function DocumentProcessingBadge({
  status,
}: {
  status: ProcessingStatus | string
}) {
  const item = config[status as ProcessingStatus] ?? config.pending

  return (
    <Badge tone={item.tone} dot>
      {item.label}
    </Badge>
  )
}
