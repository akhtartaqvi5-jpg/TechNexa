import { Link } from 'react-router-dom'
import { Icon } from './Icons'
import type { IconName } from './Icons'
import Badge from './Badge'
import type { BadgeTone } from './Badge'
import type { DocumentType, RepositoryDocument } from '../types/catalogue'
import { formatDate } from '../utils/documentFormat'

const typeConfig: Record<
  DocumentType,
  { label: string; icon: IconName; tone: BadgeTone }
> = {
  pyq: { label: 'PYQ', icon: 'papers', tone: 'accent' },
  notes: { label: 'Notes', icon: 'notes', tone: 'brand' },
  assignment: { label: 'Assignment', icon: 'notes', tone: 'info' },
  other: { label: 'Other', icon: 'papers', tone: 'neutral' },
  reference: { label: 'Reference', icon: 'book', tone: 'plum' },
}

export default function DocumentCard({
  document,
}: {
  document: RepositoryDocument
}) {
  const config = typeConfig[document.document_type] ?? typeConfig.reference

  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised motion-reduce:transform-none motion-reduce:transition-none">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={config.tone}>
          <Icon name={config.icon} className="h-3.5 w-3.5" />
          {config.label}
        </Badge>
        {document.exam_year && (
          <Badge tone="neutral">Exam {document.exam_year}</Badge>
        )}
      </div>

      <h3 className="mt-3 text-base leading-snug font-semibold text-ink">
        <Link
          to={`/documents/${document.id}`}
          className="rounded transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-brand-strong"
        >
          {document.title}
        </Link>
      </h3>

      <p className="mt-1.5 text-sm text-ink-muted">
        {document.subject ? (
          <Link
            to={`/subjects/${document.subject.id}`}
            className="relative z-10 rounded font-medium text-ink transition-colors hover:text-brand-strong"
          >
            {document.subject.name}
          </Link>
        ) : (
          'General resource'
        )}
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-xs text-ink-muted">
        {document.branch && <span>{document.branch.code}</span>}
        {document.semester && <span>Semester {document.semester.number}</span>}
        <span>Uploaded {formatDate(document.uploaded_at)}</span>
      </div>

      <Link
        to={`/documents/${document.id}`}
        className="relative z-10 mt-3 inline-flex items-center gap-1 self-start rounded py-1 text-xs font-semibold text-brand-strong transition-colors hover:text-brand"
      >
        View details
        <Icon
          name="chevronRight"
          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
        />
      </Link>
    </article>
  )
}
