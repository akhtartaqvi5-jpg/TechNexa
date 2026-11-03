import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorState, LoadingState } from '../components/AsyncState'
import { Icon } from '../components/Icons'
import PageHeader from '../components/PageHeader'
import { useApiQuery } from '../hooks/useApiQuery'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../services/http'
import { uploadDocument } from '../services/documentsApi'
import { getAccessToken } from '../services/tokenStorage'
import { fetchBranches, fetchSemesters, fetchSubjects } from '../services/catalogueApi'
import type {
  Branch,
  DocumentType,
  Paginated,
  Semester,
  Subject,
} from '../types/catalogue'
import type { OwnerDocument } from '../types/documents'

const MAX_FILE_BYTES = 10 * 1024 * 1024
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
  'w-full rounded-lg border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot).toLowerCase()
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null
  }
  return (
    <p id={id} className="mt-1.5 text-xs leading-5 text-rose-300">
      {message}
    </p>
  )
}

export default function UploadResourcePage() {
  const { user } = useAuth()
  const navigate = useNavigate()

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] ?? null)
    setErrors((current) => ({ ...current, file: undefined }))
    setFormError(null)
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
      const extension = fileExtension(file.name)
      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        next.file = 'Upload a PDF, JPG, JPEG, or PNG file.'
      } else if (file.size === 0) {
        next.file = 'The selected file is empty.'
      } else if (file.size > MAX_FILE_BYTES) {
        next.file = 'The file is too large. The maximum size is 10 MB.'
      } else if (file.type && !ALLOWED_MIME_TYPES.includes(file.type)) {
        next.file = 'The selected file type is not supported.'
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
        setFormError('The upload failed. Please try again.')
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
          eyebrow="Upload"
          title={isPrivate ? 'Saved to your private library' : 'Submitted for review'}
          description="Your file is stored privately and served only through authorized TechNexa endpoints."
          crumbs={[{ label: 'Home', to: '/' }, { label: 'Upload' }]}
        />
        <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6">
            <p className="text-xs font-semibold tracking-[0.2em] text-emerald-300 uppercase">
              Upload complete
            </p>
            <h2 className="mt-2 text-xl font-semibold text-white">
              {uploaded.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-emerald-100/80">
              {isPrivate
                ? 'This document is approved for your private library. Only you and authorized administrators can access it.'
                : 'This shared document is pending administrator review. It will appear publicly only after approval.'}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={`/documents/${uploaded.id}`}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                View document details
                <Icon name="chevronRight" className="h-4 w-4" />
              </Link>
              <Link
                to={isPrivate ? '/my-library' : '/my-contributions'}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
              >
                {isPrivate ? 'Open private library' : 'View my contributions'}
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
              >
                Upload another
              </button>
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
        description="Upload PDF, JPG, JPEG, or PNG study material. Shared uploads enter moderation before appearing in the public repository. Private uploads stay in your personal library."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Upload' }]}
      />

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Icon name="papers" className="h-4 w-4 text-cyan-300" />
              Document details
            </div>

            {formError && (
              <div
                className="mt-4 rounded-lg border border-rose-400/30 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200"
                role="alert"
              >
                {formError}
              </div>
            )}

            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="upload-title"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Title <span className="text-cyan-400">*</span>
                </label>
                <input
                  id="upload-title"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value)
                    setErrors((current) => ({ ...current, title: undefined }))
                  }}
                  placeholder="e.g. Data Structures PYQ 2025"
                  disabled={uploading}
                  aria-invalid={errors.title ? true : undefined}
                  aria-describedby={errors.title ? 'upload-title-error' : undefined}
                  className={inputClass}
                />
                <FieldError id="upload-title-error" message={errors.title} />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="upload-branch"
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Branch <span className="text-cyan-400">*</span>
                  </label>
                  <select
                    id="upload-branch"
                    value={branchId}
                    onChange={(event) => {
                      setBranchId(event.target.value)
                      setSubjectId('')
                      setErrors((current) => ({ ...current, branch: undefined }))
                    }}
                    disabled={uploading || options.loading}
                    className={inputClass}
                  >
                    <option value="">
                      {options.loading ? 'Loading…' : 'Choose branch'}
                    </option>
                    {options.data?.branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.code} — {branch.name}
                      </option>
                    ))}
                  </select>
                  <FieldError id="upload-branch-error" message={errors.branch} />
                </div>

                <div>
                  <label
                    htmlFor="upload-semester"
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Semester <span className="text-cyan-400">*</span>
                  </label>
                  <select
                    id="upload-semester"
                    value={semesterId}
                    onChange={(event) => {
                      setSemesterId(event.target.value)
                      setSubjectId('')
                      setErrors((current) => ({ ...current, semester: undefined }))
                    }}
                    disabled={uploading || options.loading}
                    className={inputClass}
                  >
                    <option value="">
                      {options.loading ? 'Loading…' : 'Choose semester'}
                    </option>
                    {options.data?.semesters.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        Semester {semester.number}
                      </option>
                    ))}
                  </select>
                  <FieldError
                    id="upload-semester-error"
                    message={errors.semester}
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-subject"
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Subject <span className="text-cyan-400">*</span>
                  </label>
                  <select
                    id="upload-subject"
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.target.value)
                      setErrors((current) => ({ ...current, subject: undefined }))
                    }}
                    disabled={uploading || subjectOptions.loading}
                    className={inputClass}
                  >
                    <option value="">
                      {subjectOptions.loading ? 'Loading…' : 'Choose subject'}
                    </option>
                    {subjectOptions.data?.items.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.code} — {subject.name}
                      </option>
                    ))}
                  </select>
                  <FieldError
                    id="upload-subject-error"
                    message={errors.subject}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="upload-type"
                    className="mb-1.5 block text-sm font-medium text-slate-200"
                  >
                    Document type <span className="text-cyan-400">*</span>
                  </label>
                  <select
                    id="upload-type"
                    value={documentType}
                    onChange={(event) =>
                      setDocumentType(event.target.value as DocumentType)
                    }
                    disabled={uploading}
                    className={inputClass}
                  >
                    <option value="pyq">PYQ — Previous year paper</option>
                    <option value="notes">Notes</option>
                    <option value="assignment">Assignment</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="upload-exam-year"
                      className="mb-1.5 block text-sm font-medium text-slate-200"
                    >
                      Exam year
                    </label>
                    <input
                      id="upload-exam-year"
                      type="number"
                      inputMode="numeric"
                      min={1900}
                      max={2100}
                      value={examYear}
                      onChange={(event) => {
                        setExamYear(event.target.value)
                        setErrors((current) => ({
                          ...current,
                          examYear: undefined,
                        }))
                      }}
                      placeholder="e.g. 2025"
                      disabled={uploading}
                      className={inputClass}
                    />
                    <FieldError
                      id="upload-exam-year-error"
                      message={errors.examYear}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="upload-unit"
                      className="mb-1.5 block text-sm font-medium text-slate-200"
                    >
                      Unit
                    </label>
                    <input
                      id="upload-unit"
                      value={unit}
                      onChange={(event) => {
                        setUnit(event.target.value)
                        setErrors((current) => ({ ...current, unit: undefined }))
                      }}
                      placeholder="e.g. Unit 2"
                      disabled={uploading}
                      className={inputClass}
                    />
                    <FieldError id="upload-unit-error" message={errors.unit} />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="upload-description"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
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
                  placeholder="Optional context, topics covered, or notes for reviewers"
                  disabled={uploading}
                  className={inputClass}
                />
                <FieldError
                  id="upload-description-error"
                  message={errors.description}
                />
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-200">
                  Visibility <span className="text-cyan-400">*</span>
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      visibility === 'shared'
                        ? 'border-cyan-400/50 bg-cyan-400/10'
                        : 'border-white/10 bg-slate-950/40 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="shared"
                      checked={visibility === 'shared'}
                      onChange={() => setVisibility('shared')}
                      disabled={uploading}
                      className="sr-only"
                    />
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Icon name="branch" className="h-4 w-4 text-cyan-300" />
                      Shared resource
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      Submitted for administrator review. Approved files appear
                      in the public repository.
                    </span>
                  </label>

                  <label
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      visibility === 'private'
                        ? 'border-emerald-400/50 bg-emerald-400/10'
                        : 'border-white/10 bg-slate-950/40 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      value="private"
                      checked={visibility === 'private'}
                      onChange={() => setVisibility('private')}
                      disabled={uploading}
                      className="sr-only"
                    />
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Icon name="book" className="h-4 w-4 text-emerald-300" />
                      Private library
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      Visible only to you and authorized administrators. Never
                      listed publicly or sent to shared moderation.
                    </span>
                  </label>
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="upload-file"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  File <span className="text-cyan-400">*</span>
                </label>
                <input
                  id="upload-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handleFileChange}
                  disabled={uploading}
                  aria-invalid={errors.file ? true : undefined}
                  aria-describedby={
                    errors.file ? 'upload-file-error' : 'upload-file-hint'
                  }
                  className="block w-full cursor-pointer rounded-lg border border-white/15 bg-slate-950/70 text-sm text-slate-300 file:mr-4 file:cursor-pointer file:border-0 file:bg-white/10 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-white/15"
                />
                <p
                  id="upload-file-hint"
                  className="mt-1.5 text-xs leading-5 text-slate-500"
                >
                  PDF, JPG, JPEG, or PNG. Maximum 10 MB. Files are scanned for
                  type and basic integrity before storage.
                </p>
                <FieldError id="upload-file-error" message={errors.file} />
                {file && (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Selected: {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                  </p>
                )}
              </div>

              {uploading && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span>Uploading…</span>
                    <span>{progress}%</span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-white/10"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    aria-label="Upload progress"
                  >
                    <div
                      className="h-full rounded-full bg-cyan-400 transition-[width]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {uploading ? (
                    <>
                      <span
                        className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950"
                        aria-hidden="true"
                      />
                      Uploading…
                    </>
                  ) : (
                    <>
                      <Icon name="arrow" className="h-4 w-4" />
                      Upload document
                    </>
                  )}
                </button>
                <span className="text-xs text-slate-500">
                  Uploading as {user?.name ?? 'your account'}
                </span>
              </div>
            </div>
          </form>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">
                What happens next?
              </h2>
              <ol className="mt-3 space-y-3 text-sm leading-6 text-slate-400">
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/15 text-[11px] font-semibold text-cyan-300">
                    1
                  </span>
                  The backend validates the extension, MIME type, size, and file
                  integrity.
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/15 text-[11px] font-semibold text-cyan-300">
                    2
                  </span>
                  The file is hashed and checked for duplicates, then stored
                  under a generated name.
                </li>
                <li className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/15 text-[11px] font-semibold text-cyan-300">
                    3
                  </span>
                  Shared files wait for moderation. Private files are available
                  immediately in your library.
                </li>
              </ol>
            </div>

            {options.error && (
              <ErrorState
                message={options.error}
                onRetry={options.reload}
                backTo="/branches"
              />
            )}
            {options.loading && <LoadingState label="Loading catalogue…" />}

            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-5">
              <p className="text-sm font-semibold text-amber-100">
                Before you upload
              </p>
              <p className="mt-2 text-xs leading-5 text-amber-100/70">
                Only upload material you have the right to share. Do not upload
                executable files, scripts, or personal information. Removed or
                rejected files remain visible in your contribution history with
                the moderation reason.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
