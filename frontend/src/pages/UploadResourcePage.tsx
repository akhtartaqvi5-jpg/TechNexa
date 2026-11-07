import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import Card from '../components/Card'
import DocumentStatusBadge from '../components/DocumentStatusBadge'
import FormField from '../components/FormField'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import SelectField from '../components/SelectField'
import { buttonClasses } from '../components/buttonStyles'
import { useApiQuery } from '../hooks/useApiQuery'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../services/http'
import { uploadDocument } from '../services/documentsApi'
import { getAccessToken } from '../services/tokenStorage'
import {
  fetchBranches,
  fetchSemesters,
  fetchSubjects,
} from '../services/catalogueApi'
import type {
  Branch,
  DocumentType,
  Paginated,
  Semester,
  Subject,
} from '../types/catalogue'
import type { OwnerDocument } from '../types/documents'
import { documentTypeLabels, formatFileSize } from '../utils/documentFormat'

const MAX_FILE_MB = 10
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']
const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

type FilterOptions = {
  branches: Branch[]
  semesters: Semester[]
}

type FieldErrors = {
  title?: string
  branch?: string
  semester?: string
  subject?: string
  examYear?: string
  unit?: string
  description?: string
  file?: string
}

const inputClass =
  'w-full min-w-0 rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-subtle'

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot).toLowerCase()
}

function fileKindLabel(file: File): string {
  const extension = fileExtension(file.name)
  if (extension === '.pdf') {
    return 'PDF document'
  }
  if (extension === '.png') {
    return 'PNG image'
  }
  if (extension === '.jpg' || extension === '.jpeg') {
    return 'JPEG image'
  }
  return 'File'
}

function validateFile(file: File): string | undefined {
  const extension = fileExtension(file.name)

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return 'Upload a PDF, JPG, JPEG, or PNG file.'
  }
  if (file.size === 0) {
    return 'The selected file is empty.'
  }
  if (file.size > MAX_FILE_BYTES) {
    return `The file is too large. The maximum size is ${MAX_FILE_MB} MB.`
  }
  if (file.type && !ALLOWED_MIME_TYPES.includes(file.type)) {
    return 'The selected file type is not supported.'
  }
  return undefined
}

function FormSection({
  step,
  title,
  description,
  first = false,
  children,
}: {
  step: number
  title: string
  description: string
  first?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={first ? '' : 'border-t border-border pt-6'}
      aria-labelledby={`upload-section-${step}`}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong"
          aria-hidden="true"
        >
          {step}
        </span>
        <div className="min-w-0">
          <h2
            id={`upload-section-${step}`}
            className="text-sm font-semibold text-ink"
          >
            {title}
          </h2>
          <p className="mt-1 text-xs leading-5 text-ink-muted">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export default function UploadResourcePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [branchId, setBranchId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [documentType, setDocumentType] = useState<DocumentType>('pyq')
  const [visibility, setVisibility] = useState<'shared' | 'private'>('shared')
  const [examYear, setExamYear] = useState('')
  const [unit, setUnit] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploaded, setUploaded] = useState<OwnerDocument | null>(null)

  const options = useApiQuery<FilterOptions>(
    (signal) =>
      Promise.all([fetchBranches(signal), fetchSemesters(signal)]).then(
        ([branches, semesters]) => ({ branches, semesters }),
      ),
    [],
  )

  const subjectOptions = useApiQuery<Paginated<Subject>>(
    (signal) =>
      fetchSubjects(
        {
          branchId: branchId ? Number(branchId) : undefined,
          semesterId: semesterId ? Number(semesterId) : undefined,
          pageSize: 100,
        },
        signal,
      ),
    [branchId, semesterId],
  )

  const subjectReady = Boolean(branchId && semesterId)

  const applyFile = (nextFile: File | null) => {
    setFile(nextFile)
    setProgress(0)
    setFormError(null)
    setErrors((current) => ({
      ...current,
      file: nextFile ? validateFile(nextFile) : undefined,
    }))
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    applyFile(event.target.files?.[0] ?? null)
  }

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragActive(false)
    if (uploading) {
      return
    }
    const dropped = event.dataTransfer.files?.[0] ?? null
    if (dropped) {
      applyFile(dropped)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const removeFile = () => {
    applyFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const validate = (): FieldErrors => {
    const next: FieldErrors = {}
    const cleanedTitle = title.trim()

    if (cleanedTitle.length < 2) {
      next.title = 'Enter a title of at least 2 characters.'
    } else if (cleanedTitle.length > 255) {
      next.title = 'Title must be 255 characters or fewer.'
    }

    if (!branchId) {
      next.branch = 'Choose a branch.'
    }
    if (!semesterId) {
      next.semester = 'Choose a semester.'
    }
    if (!subjectId) {
      next.subject = 'Choose a subject.'
    }

    if (examYear.trim()) {
      const year = Number(examYear)
      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        next.examYear = 'Enter a year between 1900 and 2100.'
      }
    }

    if (unit.trim().length > 50) {
      next.unit = 'Unit must be 50 characters or fewer.'
    }
    if (description.trim().length > 2000) {
      next.description = 'Description must be 2000 characters or fewer.'
    }

    if (!file) {
      next.file = 'Choose a PDF, JPG, JPEG, or PNG file.'
    } else {
      const fileError = validateFile(file)
      if (fileError) {
        next.file = fileError
      }
    }

    return next
  }

  const resetForm = () => {
    setTitle('')
    setBranchId('')
    setSemesterId('')
    setSubjectId('')
    setDocumentType('pyq')
    setVisibility('shared')
    setExamYear('')
    setUnit('')
    setDescription('')
    setFile(null)
    setErrors({})
    setFormError(null)
    setProgress(0)
    setUploaded(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (uploading) {
      return
    }

    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setFormError(null)
      return
    }

    if (!file) {
      return
    }

    const token = getAccessToken()
    if (!token) {
      navigate('/login', {
        state: {
          from: { pathname: '/upload' },
          reason: 'Sign in to upload a resource.',
        },
      })
      return
    }

    setErrors({})
    setFormError(null)
    setUploading(true)
    setProgress(0)

    try {
      const document = await uploadDocument(
        {
          file,
          title: title.trim(),
          branchId: Number(branchId),
          semesterId: Number(semesterId),
          subjectId: Number(subjectId),
          documentType,
          visibility,
          examYear: examYear.trim() ? Number(examYear) : undefined,
          unit: unit.trim() || undefined,
          description: description.trim() || undefined,
        },
        token,
        setProgress,
      )
      setProgress(100)
      setUploaded(document)
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message)
      } else {
        setFormError(
          'The upload did not finish. Check your connection and try again.',
        )
      }
    } finally {
      setUploading(false)
    }
  }

  if (uploaded) {
    const isPrivate = uploaded.visibility === 'private'
    return (
      <>
        <PageHeader
          eyebrow="Upload complete"
          title={
            isPrivate ? 'Saved to your private library' : 'Submitted for review'
          }
          description={
            isPrivate
              ? 'Your file is now in your private library, where only you can open it.'
              : 'Your shared file is waiting for an administrator to review it.'
          }
          crumbs={[
            { label: 'Home', to: '/' },
            { label: 'Upload', to: '/upload' },
            { label: 'Confirmation' },
          ]}
        />
        <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-success/30 bg-surface p-6 shadow-card sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-success-soft text-success">
                <Icon name="check" className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-[0.16em] text-success uppercase">
                  {isPrivate ? 'Saved privately' : 'Submitted successfully'}
                </p>
                <h2 className="mt-1.5 font-serif text-2xl leading-tight font-semibold break-words text-ink">
                  {uploaded.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-ink-muted">
                  {isPrivate
                    ? 'Only you can open this file from your private library. It is never listed in the public repository or search.'
                    : 'This shared document is pending review. It becomes visible in the public repository only after approval.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {!isPrivate && <DocumentStatusBadge status={uploaded.status} />}
              <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs text-ink-muted">
                {documentTypeLabels[uploaded.document_type]}
              </span>
              <span className="rounded-full border border-success/30 bg-success-soft px-2.5 py-1 text-xs text-success">
                {isPrivate ? 'Private library' : 'Shared repository'}
              </span>
            </div>

            <dl className="mt-6 grid gap-3 border-t border-border pt-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-muted">File</dt>
                <dd className="mt-0.5 font-medium break-words text-ink">
                  {uploaded.original_filename ?? 'Uploaded file'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Size</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {formatFileSize(uploaded.file_size)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Subject</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {uploaded.subject
                    ? `${uploaded.subject.code} — ${uploaded.subject.name}`
                    : 'General resource'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Where to find it</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {isPrivate ? 'My private library' : 'My contributions'}
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to={`/documents/${uploaded.id}`}
                state={{ uploaded: true }}
                className={buttonClasses({ variant: 'primary' })}
              >
                View document details
                <Icon name="chevronRight" className="h-4 w-4" />
              </Link>
              <Link
                to={isPrivate ? '/my-library' : '/my-contributions'}
                className={buttonClasses({ variant: 'secondary' })}
              >
                {isPrivate ? 'Open private library' : 'View my contributions'}
              </Link>
              <Button variant="ghost" onClick={resetForm}>
                Upload another
              </Button>
            </div>
          </div>
        </section>
      </>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Upload"
        title="Share a resource or save a private file"
        description={`Add a PDF, JPG, JPEG, or PNG file up to ${MAX_FILE_MB} MB. Shared uploads are reviewed before they appear in the repository. Private uploads stay in your library.`}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Upload' }]}
      />

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="min-w-0 p-5 sm:p-6">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-6"
              aria-busy={uploading}
            >
              {formError && (
                <div
                  className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
                  role="alert"
                >
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="leading-6">{formError}</span>
                </div>
              )}

              <FormSection
                step={1}
                title="Resource information"
                description="Describe the file so students and reviewers know what it contains."
                first
              >
                <div className="space-y-5">
                  <FormField
                    id="upload-title"
                    label="Document title"
                    value={title}
                    onChange={(event) => {
                      setTitle(event.target.value)
                      setErrors((current) => ({
                        ...current,
                        title: undefined,
                      }))
                    }}
                    onBlur={() => {
                      if (title.trim().length < 2) {
                        setErrors((current) => ({
                          ...current,
                          title: 'Enter a title of at least 2 characters.',
                        }))
                      }
                    }}
                    error={errors.title}
                    hint="Use a clear name, for example Data Structures PYQ 2025."
                    placeholder="e.g. Data Structures PYQ 2025"
                    disabled={uploading}
                    required
                  />

                  <div className="grid gap-4 sm:grid-cols-3">
                    <SelectField
                      id="upload-type"
                      label="Document type"
                      value={documentType}
                      onChange={(event) =>
                        setDocumentType(event.target.value as DocumentType)
                      }
                      disabled={uploading}
                      required
                      className="sm:col-span-1"
                    >
                      <option value="pyq">Previous year paper</option>
                      <option value="notes">Notes</option>
                      <option value="assignment">Assignment</option>
                      <option value="reference">Reference</option>
                      <option value="other">Other</option>
                    </SelectField>

                    <FormField
                      id="upload-exam-year"
                      label="Exam year"
                      type="number"
                      value={examYear}
                      onChange={(event) => {
                        setExamYear(event.target.value)
                        setErrors((current) => ({
                          ...current,
                          examYear: undefined,
                        }))
                      }}
                      error={errors.examYear}
                      hint="Optional."
                      placeholder="e.g. 2025"
                      autoComplete="off"
                      disabled={uploading}
                    />

                    <FormField
                      id="upload-unit"
                      label="Unit"
                      value={unit}
                      onChange={(event) => {
                        setUnit(event.target.value)
                        setErrors((current) => ({
                          ...current,
                          unit: undefined,
                        }))
                      }}
                      error={errors.unit}
                      hint="Optional, for example Unit 2."
                      placeholder="e.g. Unit 2"
                      autoComplete="off"
                      disabled={uploading}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="upload-description"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      Description
                    </label>
                    <textarea
                      id="upload-description"
                      value={description}
                      onChange={(event) => {
                        setDescription(event.target.value)
                        setErrors((current) => ({
                          ...current,
                          description: undefined,
                        }))
                      }}
                      rows={3}
                      maxLength={2000}
                      placeholder="Optional context, topics covered, or a note for reviewers"
                      disabled={uploading}
                      aria-invalid={errors.description ? true : undefined}
                      aria-describedby={
                        errors.description
                          ? 'upload-description-error'
                          : 'upload-description-hint'
                      }
                      className={inputClass}
                    />
                    {errors.description ? (
                      <p
                        id="upload-description-error"
                        className="mt-1.5 text-xs leading-5 font-medium text-danger"
                      >
                        {errors.description}
                      </p>
                    ) : (
                      <p
                        id="upload-description-hint"
                        className="mt-1.5 text-xs leading-5 text-ink-muted"
                      >
                        Optional. {description.length}/2000 characters.
                      </p>
                    )}
                  </div>
                </div>
              </FormSection>

              <FormSection
                step={2}
                title="Academic classification"
                description="Choose the branch, semester, and subject this resource belongs to."
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <SelectField
                    id="upload-branch"
                    label="Branch"
                    value={branchId}
                    onChange={(event) => {
                      setBranchId(event.target.value)
                      setSubjectId('')
                      setErrors((current) => ({
                        ...current,
                        branch: undefined,
                        subject: undefined,
                      }))
                    }}
                    error={errors.branch}
                    disabled={uploading || options.loading}
                    required
                  >
                    <option value="">
                      {options.loading ? 'Loading branches…' : 'Choose branch'}
                    </option>
                    {options.data?.branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.code} — {branch.name}
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    id="upload-semester"
                    label="Semester"
                    value={semesterId}
                    onChange={(event) => {
                      setSemesterId(event.target.value)
                      setSubjectId('')
                      setErrors((current) => ({
                        ...current,
                        semester: undefined,
                        subject: undefined,
                      }))
                    }}
                    error={errors.semester}
                    disabled={uploading || options.loading}
                    required
                  >
                    <option value="">
                      {options.loading
                        ? 'Loading semesters…'
                        : 'Choose semester'}
                    </option>
                    {options.data?.semesters.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        Semester {semester.number}
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    id="upload-subject"
                    label="Subject"
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.target.value)
                      setErrors((current) => ({
                        ...current,
                        subject: undefined,
                      }))
                    }}
                    error={errors.subject}
                    hint={
                      subjectReady
                        ? undefined
                        : 'Choose a branch and semester first.'
                    }
                    disabled={
                      uploading || !subjectReady || subjectOptions.loading
                    }
                    required
                  >
                    <option value="">
                      {subjectOptions.loading
                        ? 'Loading subjects…'
                        : 'Choose subject'}
                    </option>
                    {subjectOptions.data?.items.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.code} — {subject.name}
                      </option>
                    ))}
                  </SelectField>
                </div>

                {options.error && (
                  <div
                    className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
                    role="alert"
                  >
                    <p>{options.error}</p>
                    <button
                      type="button"
                      onClick={options.reload}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-danger/40 underline-offset-2"
                    >
                      <Icon name="refresh" className="h-3.5 w-3.5" />
                      Try loading the catalogue again
                    </button>
                  </div>
                )}

                {subjectOptions.error && subjectReady && (
                  <div
                    className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
                    role="alert"
                  >
                    <p>{subjectOptions.error}</p>
                    <button
                      type="button"
                      onClick={subjectOptions.reload}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-danger/40 underline-offset-2"
                    >
                      <Icon name="refresh" className="h-3.5 w-3.5" />
                      Try loading subjects again
                    </button>
                  </div>
                )}

                {!subjectOptions.loading &&
                  subjectReady &&
                  !subjectOptions.error &&
                  subjectOptions.data?.items.length === 0 && (
                    <p className="mt-4 rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-3 text-sm text-warning-ink">
                      No subjects are listed for this branch and semester yet.
                      Choose another combination or contact your administrator.
                    </p>
                  )}
              </FormSection>

              <FormSection
                step={3}
                title="File selection"
                description={`PDF, JPG, JPEG, or PNG only. The maximum file size is ${MAX_FILE_MB} MB.`}
              >
                <label
                  htmlFor="upload-file"
                  onDragEnter={(event) => {
                    event.preventDefault()
                    if (!uploading) {
                      setDragActive(true)
                    }
                  }}
                  onDragOver={(event) => {
                    event.preventDefault()
                    if (!uploading) {
                      setDragActive(true)
                    }
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-brand/30 focus-within:ring-offset-2 focus-within:ring-offset-surface ${
                    uploading
                      ? 'cursor-not-allowed border-border bg-surface-muted opacity-70'
                      : dragActive
                        ? 'border-brand bg-brand-soft'
                        : file
                          ? 'border-brand/40 bg-brand-soft/60 hover:border-brand'
                          : 'border-border-strong bg-surface-muted hover:border-brand/60 hover:bg-brand-soft/40'
                  }`}
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-brand/20 bg-surface text-brand-strong"
                    aria-hidden="true"
                  >
                    <Icon name="upload" className="h-5 w-5" />
                  </span>
                  <span className="mt-3 text-sm font-semibold text-ink">
                    {file
                      ? 'Choose a different file'
                      : 'Choose a file or drag it here'}
                  </span>
                  <span className="mt-1 text-xs leading-5 text-ink-muted">
                    {file
                      ? file.name
                      : `PDF, JPG, JPEG, or PNG · up to ${MAX_FILE_MB} MB`}
                  </span>
                  <input
                    ref={fileInputRef}
                    id="upload-file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={handleFileChange}
                    disabled={uploading}
                    aria-invalid={errors.file ? true : undefined}
                    aria-describedby={
                      errors.file ? 'upload-file-error' : 'upload-file-hint'
                    }
                    className="sr-only"
                  />
                </label>

                <p
                  id="upload-file-hint"
                  className="mt-2 text-xs leading-5 text-ink-muted"
                >
                  We check the file type and size before accepting it.
                </p>

                {errors.file && (
                  <p
                    id="upload-file-error"
                    className="mt-1.5 text-xs leading-5 font-medium text-danger"
                  >
                    {errors.file}
                  </p>
                )}

                {file && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-strong">
                        <Icon name="papers" className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {file.name}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {fileKindLabel(file)} · {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={removeFile}
                      disabled={uploading}
                      aria-label={`Remove ${file.name}`}
                    >
                      <Icon name="trash" className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                )}
              </FormSection>

              <FormSection
                step={4}
                title="Visibility"
                description="Choose who can see this resource after you upload it."
              >
                <fieldset>
                  <legend className="sr-only">Visibility</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                        visibility === 'shared'
                          ? 'border-brand/50 bg-brand-soft'
                          : 'border-border bg-surface hover:border-border-strong'
                      } ${uploading ? 'cursor-not-allowed opacity-70' : ''}`}
                    >
                      <input
                        type="radio"
                        name="visibility"
                        value="shared"
                        checked={visibility === 'shared'}
                        onChange={() => setVisibility('shared')}
                        disabled={uploading}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-strong"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                          <Icon
                            name="branch"
                            className="h-4 w-4 text-brand-strong"
                          />
                          Shared resource
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-ink-muted">
                          Submitted for administrator review. If approved, it
                          appears in the public repository.
                        </span>
                      </span>
                    </label>

                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                        visibility === 'private'
                          ? 'border-success/50 bg-success-soft'
                          : 'border-border bg-surface hover:border-border-strong'
                      } ${uploading ? 'cursor-not-allowed opacity-70' : ''}`}
                    >
                      <input
                        type="radio"
                        name="visibility"
                        value="private"
                        checked={visibility === 'private'}
                        onChange={() => setVisibility('private')}
                        disabled={uploading}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-success"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                          <Icon name="book" className="h-4 w-4 text-success" />
                          Private library
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-ink-muted">
                          Saved to your library immediately. Only you can open
                          it, and it never appears in public search.
                        </span>
                      </span>
                    </label>
                  </div>
                </fieldset>

                <p
                  className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs leading-5 ${
                    visibility === 'private'
                      ? 'border-success/30 bg-success-soft text-success'
                      : 'border-brand/30 bg-brand-soft text-brand-strong'
                  }`}
                  role="status"
                >
                  {visibility === 'private'
                    ? 'This file will be saved to your private library as soon as you upload it.'
                    : 'This file will be submitted for review. It stays private until an administrator approves it.'}
                </p>
              </FormSection>

              <FormSection
                step={5}
                title="Review and submit"
                description="Check the details above, then finish your upload."
              >
                {uploading && (
                  <div className="mb-5" role="status" aria-live="polite">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted">
                      <span>
                        {progress === 0
                          ? 'Preparing upload…'
                          : progress >= 100
                            ? 'Finishing submission…'
                            : `Uploading file… ${progress}%`}
                      </span>
                      <span>{progress}%</span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-surface-muted"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                      aria-label="Upload progress"
                    >
                      <div
                        className="h-full rounded-full bg-brand-strong transition-[width]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      Keep this page open until the confirmation appears.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
                  <Button type="submit" size="lg" disabled={uploading}>
                    {uploading ? (
                      <>
                        <span
                          className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
                          aria-hidden="true"
                        />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <Icon name="upload" className="h-4 w-4" />
                        {visibility === 'private'
                          ? 'Save to private library'
                          : 'Submit for review'}
                      </>
                    )}
                  </Button>
                  <span className="text-xs text-ink-muted">
                    Uploading as {user?.name ?? 'your account'}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-5 text-ink-muted">
                  By uploading, you confirm that you have the right to share
                  this material. Do not upload personal information.
                </p>
              </FormSection>
            </form>
          </Card>

          <aside className="min-w-0 space-y-4">
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-ink">
                What happens next?
              </h2>              <ol className="mt-3 space-y-3 text-sm leading-6 text-ink-muted">
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand-strong">
                    1
                  </span>
                  We check the file type and size.
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand-strong">
                    2
                  </span>
                  {visibility === 'private'
                    ? 'The file is saved to your private library.'
                    : 'An administrator reviews the shared file.'}
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand-strong">
                    3
                  </span>
                  {visibility === 'private'
                    ? 'Only you can open it. It never appears in public search.'
                    : 'If approved, it appears in the repository for other students.'}
                </li>
              </ol>
            </Card>

            <div className="rounded-2xl border border-warning/30 bg-warning-soft p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-warning-ink">
                <Icon name="alert" className="h-4 w-4 shrink-0" />
                Before you upload
              </p>
              <p className="mt-2 text-xs leading-5 text-warning-ink">
                Only upload material you have the right to share. Remove personal
                information from notes and assignments before uploading.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
