import { apiRequest } from './http'
import type {
  Branch,
  DocumentFilters,
  Paginated,
  RepositoryDocument,
  Semester,
  Subject,
  SubjectFilters,
} from '../types/catalogue'

type QueryValue = string | number | undefined | null

function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }

  const query = search.toString()
  return query ? `?${query}` : ''
}

export function fetchBranches(signal?: AbortSignal): Promise<Branch[]> {
  return apiRequest<Branch[]>('/api/branches', { signal })
}

export function fetchBranch(
  branchId: number,
  signal?: AbortSignal,
): Promise<Branch> {
  return apiRequest<Branch>(`/api/branches/${branchId}`, { signal })
}

export function fetchSemesters(signal?: AbortSignal): Promise<Semester[]> {
  return apiRequest<Semester[]>('/api/semesters', { signal })
}

export function fetchSubjects(
  filters: SubjectFilters = {},
  signal?: AbortSignal,
): Promise<Paginated<Subject>> {
  const query = buildQuery({
    branch_id: filters.branchId,
    semester_id: filters.semesterId,
    q: filters.q,
    page: filters.page,
    page_size: filters.pageSize,
  })

  return apiRequest<Paginated<Subject>>(`/api/subjects${query}`, { signal })
}

export function fetchSubject(
  subjectId: number,
  signal?: AbortSignal,
): Promise<Subject> {
  return apiRequest<Subject>(`/api/subjects/${subjectId}`, { signal })
}

export function fetchDocuments(
  filters: DocumentFilters = {},
  signal?: AbortSignal,
): Promise<Paginated<RepositoryDocument>> {
  const query = buildQuery({
    branch_id: filters.branchId,
    semester_id: filters.semesterId,
    subject_id: filters.subjectId,
    document_type: filters.documentType,
    exam_year: filters.examYear,
    q: filters.q,
    page: filters.page,
    page_size: filters.pageSize,
  })

  return apiRequest<Paginated<RepositoryDocument>>(`/api/documents${query}`, {
    signal,
  })
}

export function fetchDocument(
  documentId: number,
  signal?: AbortSignal,
): Promise<RepositoryDocument> {
  return apiRequest<RepositoryDocument>(`/api/documents/${documentId}`, {
    signal,
  })
}
