import type { BranchSummary, DocumentType, Semester } from './catalogue'

export type DocumentStatus = 'pending' | 'approved' | 'rejected' | 'removed'
export type DocumentVisibility = 'shared' | 'private' | 'public'
export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed'
export type PageProcessingStatus = 'completed' | 'needs_review' | 'failed'
export type ExtractionMethod = 'pdf_text' | 'ocr' | 'none'

export type DocumentSubject = {
  id: number
  name: string
  code: string
}

export type DocumentSummary = {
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
  subject: DocumentSubject | null
  branch: BranchSummary | null
  semester: Semester | null
}

export type OwnerDocument = DocumentSummary & {
  visibility: DocumentVisibility
  status: DocumentStatus
  original_filename: string | null
  mime_type: string | null
  file_size: number | null
  approved_at: string | null
  moderation_reason: string | null
  owner_id: number
  processing_status: ProcessingStatus
  processing_error: string | null
  processed_at: string | null
  page_count: number | null
}

export type AdminDocument = OwnerDocument & {
  owner: {
    id: number
    name: string
    email: string
  }
  approved_by: {
    id: number
    name: string
  } | null
}

export type DocumentPage<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
}

export type ModerationLogEntry = {
  id: number
  admin_id: number | null
  admin_name: string | null
  previous_status: DocumentStatus
  new_status: DocumentStatus
  reason: string | null
  created_at: string
}

export type ModerationHistory = {
  document_id: number
  items: ModerationLogEntry[]
}

export type DocumentProcessingStatus = {
  document_id: number
  processing_status: ProcessingStatus
  processing_error: string | null
  processed_at: string | null
  page_count: number | null
  pages_total: number
  pages_completed: number
  pages_needs_review: number
  pages_failed: number
  ocr_available: boolean
}

export type ExtractedPage = {
  page_number: number
  extracted_text: string
  extraction_method: ExtractionMethod
  confidence: number | null
  processing_status: PageProcessingStatus
  error_message: string | null
}

export type ExtractedPageList = {
  document_id: number
  items: ExtractedPage[]
  total: number
  page: number
  page_size: number
}

export type ReprocessResponse = DocumentProcessingStatus & {
  queued: boolean
}

export type UploadDocumentInput = {
  file: File
  title: string
  branchId: number
  semesterId: number
  subjectId: number
  documentType: DocumentType
  visibility: 'shared' | 'private'
  examYear?: number
  unit?: string
  description?: string
}
