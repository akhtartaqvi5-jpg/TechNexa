export type Branch = {
  id: number
  name: string
  code: string
  created_at: string
}

export type BranchSummary = Pick<Branch, 'id' | 'name' | 'code'>

export type Semester = {
  id: number
  number: number
}

export type Subject = {
  id: number
  name: string
  code: string
  branch: BranchSummary
  semester: Semester
}

export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
}

export type DocumentType =
  | 'pyq'
  | 'notes'
  | 'assignment'
  | 'other'
  | 'reference'

export type RepositoryDocument = {
  id: number
  title: string
  document_type: DocumentType
  visibility: string
  status: string
  exam_year: number | null
  unit: string | null
  description: string | null
  mime_type: string | null
  uploaded_at: string
  is_demo: boolean
  subject: { id: number; name: string; code: string } | null
  branch: BranchSummary | null
  semester: Semester | null
}

export type SubjectFilters = {
  branchId?: number
  semesterId?: number
  q?: string
  page?: number
  pageSize?: number
}

export type DocumentFilters = {
  branchId?: number
  semesterId?: number
  subjectId?: number
  documentType?: DocumentType
  examYear?: number
  q?: string
  page?: number
  pageSize?: number
}
