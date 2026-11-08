import type { DocumentType } from '../types/catalogue'

export const DOCUMENT_TYPES: DocumentType[] = [
  'pyq',
  'notes',
  'assignment',
  'other',
  'reference',
]

export type RepositoryUrlState = {
  branchId: string
  semesterId: string
  subjectId: string
  documentType: DocumentType | ''
  examYear: string
  q: string
  page: number
}

export type SubjectUrlState = {
  q: string
  page: number
}

/** Read a positive integer page number, falling back to page 1. */
export function readPage(value: string | null): number {
  if (!value) {
    return 1
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
}

/** Keep a positive integer filter value, or discard an invalid one. */
export function readPositiveInt(value: string | null): string {
  if (!value) {
    return ''
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? String(parsed) : ''
}

export function readDocumentType(value: string | null): DocumentType | '' {
  return value !== null && (DOCUMENT_TYPES as string[]).includes(value)
    ? (value as DocumentType)
    : ''
}

export function readExamYear(value: string | null): string {
  if (!value) {
    return ''
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2100
    ? String(parsed)
    : ''
}

export function readSearchQuery(value: string | null, maxLength = 200): string {
  return (value ?? '').trim().slice(0, maxLength)
}

/** Add or remove URL parameters, optionally resetting pagination. */
export function withParamUpdates(
  current: URLSearchParams,
  updates: Record<string, string | null | undefined>,
  options: { resetPage?: boolean } = {},
): URLSearchParams {
  const next = new URLSearchParams(current)

  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === '') {
      next.delete(key)
    } else {
      next.set(key, value)
    }
  }

  if (options.resetPage) {
    next.delete('page')
  }

  return next
}

export function readRepositoryState(
  searchParams: URLSearchParams,
): RepositoryUrlState {
  return {
    branchId: readPositiveInt(searchParams.get('branch_id')),
    semesterId: readPositiveInt(searchParams.get('semester_id')),
    subjectId: readPositiveInt(searchParams.get('subject_id')),
    documentType: readDocumentType(searchParams.get('document_type')),
    examYear: readExamYear(searchParams.get('exam_year')),
    q: readSearchQuery(searchParams.get('q')),
    page: readPage(searchParams.get('page')),
  }
}

export function readSubjectState(
  searchParams: URLSearchParams,
): SubjectUrlState {
  return {
    q: readSearchQuery(searchParams.get('q'), 100),
    page: readPage(searchParams.get('page')),
  }
}

export function pageParam(page: number): string | null {
  return page > 1 ? String(page) : null
}

export function buildSubjectSearchUrl(query: string): string {
  const params = new URLSearchParams()
  const trimmed = query.trim()
  if (trimmed) {
    params.set('q', trimmed)
  }
  const search = params.toString()
  return search ? `/subjects?${search}` : '/subjects'
}

export function buildRepositorySearchUrl(query: string): string {
  const params = new URLSearchParams()
  const trimmed = query.trim()
  if (trimmed) {
    params.set('q', trimmed)
  }
  const search = params.toString()
  return search ? `/repository?${search}` : '/repository'
}
