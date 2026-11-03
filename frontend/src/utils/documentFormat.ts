import type { DocumentType } from '../types/catalogue'

export const documentTypeLabels: Record<DocumentType, string> = {
  pyq: 'Previous Year Paper',
  notes: 'Notes',
  assignment: 'Assignment',
  other: 'Other',
  reference: 'Reference',
}

export function formatDate(value: string | null): string {
  if (!value) {
    return 'Unknown date'
  }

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

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes < 0) {
    return 'Unknown size'
  }
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
