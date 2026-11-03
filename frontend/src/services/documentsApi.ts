import {
  API_BASE_URL,
  ApiError,
  apiErrorFromText,
  apiRequest,
  apiRequestBlob,
  notifyUnauthorized,
} from './http'
import type { BlobResponse } from './http'
import type {
  AdminDocument,
  DocumentPage,
  DocumentProcessingStatus,
  DocumentStatus,
  ExtractedPageList,
  ModerationHistory,
  OwnerDocument,
  ReprocessResponse,
  UploadDocumentInput,
} from '../types/documents'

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

export function uploadDocument(
  input: UploadDocumentInput,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<OwnerDocument> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', input.file, input.file.name)
    form.append('title', input.title)
    form.append('branch_id', String(input.branchId))
    form.append('semester_id', String(input.semesterId))
    form.append('subject_id', String(input.subjectId))
    form.append('document_type', input.documentType)
    form.append('visibility', input.visibility)

    if (input.examYear !== undefined) {
      form.append('exam_year', String(input.examYear))
    }
    if (input.unit) {
      form.append('unit', input.unit)
    }
    if (input.description) {
      form.append('description', input.description)
    }

    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}/api/documents/upload`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('Accept', 'application/json')

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }

    xhr.onerror = () => {
      reject(
        new ApiError(
          0,
          'Cannot reach the TechNexa server. Check that the backend is running.',
        ),
      )
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as OwnerDocument)
        } catch {
          reject(new ApiError(0, 'The server returned an invalid response.'))
        }
        return
      }

      if (xhr.status === 401) {
        notifyUnauthorized()
      }

      reject(apiErrorFromText(xhr.status, xhr.responseText))
    }

    xhr.send(form)
  })
}

export function fetchMyUploads(
  token: string,
  signal?: AbortSignal,
  page = 1,
  pageSize = 50,
): Promise<DocumentPage<OwnerDocument>> {
  const query = buildQuery({ page, page_size: pageSize })
  return apiRequest<DocumentPage<OwnerDocument>>(
    `/api/documents/my-uploads${query}`,
    { token, signal },
  )
}

export function fetchMyLibrary(
  token: string,
  signal?: AbortSignal,
  page = 1,
  pageSize = 50,
): Promise<DocumentPage<OwnerDocument>> {
  const query = buildQuery({ page, page_size: pageSize })
  return apiRequest<DocumentPage<OwnerDocument>>(
    `/api/documents/my-library${query}`,
    { token, signal },
  )
}

export function fetchOwnerDocument(
  documentId: number,
  token: string,
  signal?: AbortSignal,
): Promise<OwnerDocument> {
  return apiRequest<OwnerDocument>(`/api/documents/${documentId}/details`, {
    token,
    signal,
  })
}

export function fetchDocumentProcessingStatus(
  documentId: number,
  token: string,
  signal?: AbortSignal,
): Promise<DocumentProcessingStatus> {
  return apiRequest<DocumentProcessingStatus>(
    `/api/documents/${documentId}/processing-status`,
    { token, signal },
  )
}

export function fetchExtractedPages(
  documentId: number,
  token: string,
  signal?: AbortSignal,
  page = 1,
  pageSize = 20,
): Promise<ExtractedPageList> {
  const query = buildQuery({ page, page_size: pageSize })
  return apiRequest<ExtractedPageList>(
    `/api/documents/${documentId}/pages${query}`,
    { token, signal },
  )
}

export function reprocessDocument(
  documentId: number,
  token: string,
): Promise<ReprocessResponse> {
  return apiRequest<ReprocessResponse>(
    `/api/documents/${documentId}/reprocess`,
    { method: 'POST', token },
  )
}

export function deletePrivateDocument(
  documentId: number,
  token: string,
): Promise<void> {
  return apiRequest<void>(`/api/documents/${documentId}`, {
    method: 'DELETE',
    token,
  })
}

export function fetchPendingDocuments(
  token: string,
  signal?: AbortSignal,
  page = 1,
  pageSize = 50,
): Promise<DocumentPage<AdminDocument>> {
  const query = buildQuery({ page, page_size: pageSize })
  return apiRequest<DocumentPage<AdminDocument>>(
    `/api/admin/documents/pending${query}`,
    { token, signal },
  )
}

export function fetchAdminDocuments(
  token: string,
  status?: DocumentStatus,
  signal?: AbortSignal,
  page = 1,
  pageSize = 50,
): Promise<DocumentPage<AdminDocument>> {
  const query = buildQuery({
    status,
    visibility: 'shared',
    page,
    page_size: pageSize,
  })
  return apiRequest<DocumentPage<AdminDocument>>(
    `/api/admin/documents${query}`,
    { token, signal },
  )
}

export function approveDocument(
  documentId: number,
  token: string,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `/api/admin/documents/${documentId}/approve`,
    { method: 'POST', token },
  )
}

export function rejectDocument(
  documentId: number,
  token: string,
  reason: string,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `/api/admin/documents/${documentId}/reject`,
    { method: 'POST', token, body: { reason } },
  )
}

export function removeDocument(
  documentId: number,
  token: string,
  reason: string,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `/api/admin/documents/${documentId}/remove`,
    { method: 'POST', token, body: { reason } },
  )
}

export function fetchModerationHistory(
  documentId: number,
  token: string,
  signal?: AbortSignal,
): Promise<ModerationHistory> {
  return apiRequest<ModerationHistory>(
    `/api/admin/documents/${documentId}/moderation-history`,
    { token, signal },
  )
}

export function fetchDocumentView(
  documentId: number,
  token: string | null,
  signal?: AbortSignal,
): Promise<BlobResponse> {
  return apiRequestBlob(`/api/documents/${documentId}/view`, { token, signal })
}

export function fetchDocumentDownload(
  documentId: number,
  token: string,
  signal?: AbortSignal,
): Promise<BlobResponse> {
  return apiRequestBlob(`/api/documents/${documentId}/download`, {
    token,
    signal,
  })
}

export function fetchAdminPreview(
  documentId: number,
  token: string,
  signal?: AbortSignal,
): Promise<BlobResponse> {
  return apiRequestBlob(`/api/admin/documents/${documentId}/preview`, {
    token,
    signal,
  })
}
