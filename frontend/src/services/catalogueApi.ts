import { apiRequest } from './http'
import { buildQuery } from '../utils/query'
import type {
  Branch,
  DocumentFilters,
  Paginated,
  RepositoryDocument,
  Semester,
  Subject,
  SubjectFilters,
} from '../types/catalogue'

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
