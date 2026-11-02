import { Link } from 'react-router-dom'
import { Icon } from './Icons'
import type { IconName } from './Icons'
import type { DocumentType, RepositoryDocument } from '../types/catalogue'

const typeConfig: Record<
  DocumentType,
  { label: string; icon: IconName; className: string }
> = {
  pyq: {
    label: 'PYQ',
    icon: 'papers',
    className: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300',
  },
  notes: {
    label: 'Notes',
    icon: 'notes',
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  reference: {
    label: 'Reference',
    icon: 'book',
    className: 'border-indigo-400/30 bg-indigo-400/10 text-indigo-300',
  },
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Unknown date'
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function DocumentCard({
  document,
}: {
  document: RepositoryDocument
}) {
  const config = typeConfig[document.document_type] ?? typeConfig.reference

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-white/20">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${config.className}`}
        >
          <Icon name={config.icon} className="h-3.5 w-3.5" />
          {config.label}
        </span>
        {document.exam_year && (
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300">
            Exam {document.exam_year}
          </span>
        )}
      </div>

      <h3 className="mt-3 text-base font-semibold text-white">
        {document.title}
      </h3>

      <p className="mt-1.5 text-sm text-slate-400">
        {document.subject ? (
          <Link
            to={`/subjects/${document.subject.id}`}
            className="font-medium text-slate-300 transition-colors hover:text-cyan-300"
          >
            {document.subject.name}
          </Link>
        ) : (
          'General resource'
        )}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 pt-3 text-xs text-slate-500">
        {document.branch && <span>{document.branch.code}</span>}
        {document.semester && <span>Semester {document.semester.number}</span>}
        <span>Uploaded {formatDate(document.uploaded_at)}</span>
      </div>
    </article>
  )
}
