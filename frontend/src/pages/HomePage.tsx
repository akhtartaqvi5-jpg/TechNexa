import { Link } from 'react-router-dom'
import BackendStatus from '../components/BackendStatus'
import FeatureCard from '../components/FeatureCard'
import { Icon } from '../components/Icons'
import type { IconName } from '../components/Icons'

const features: {
  icon: IconName
  title: string
  description: string
  tag: string
}[] = [
  {
    icon: 'papers',
    title: 'Previous Year Papers',
    description:
      'Find PYQs organized by branch, semester, and subject so you always know what to practice next.',
    tag: 'Library',
  },
  {
    icon: 'notes',
    title: 'Study Notes Repository',
    description:
      'A single home for curated notes, reference material, and concise revision sheets.',
    tag: 'Library',
  },
  {
    icon: 'search',
    title: 'Smart Document Search',
    description:
      'Search across papers and notes to jump straight to the topic, question, or formula you need.',
    tag: 'Search',
  },
  {
    icon: 'scan',
    title: 'Handwritten Notes Recognition',
    description:
      'Turn scanned and handwritten English notes into clean, searchable text for later study.',
    tag: 'Recognition',
  },
  {
    icon: 'analysis',
    title: 'Frequently Asked Analysis',
    description:
      'Spot repeated questions and high-weight topics so revision time goes where it matters most.',
    tag: 'Insights',
  },
  {
    icon: 'answers',
    title: 'Answer Retrieval',
    description:
      'Get answers grounded in your uploaded notes and trusted educational sources — never guesswork.',
    tag: 'Answers',
  },
]

const roadmap = [
  {
    phase: 'Phase 1',
    title: 'Frontend foundation',
    description:
      'React, TypeScript, Vite, Tailwind CSS, project structure, and this homepage.',
    status: 'Complete',
  },
  {
    phase: 'Phase 2',
    title: 'Backend API',
    description:
      'FastAPI, SQLAlchemy, and SQLite — health checks and the initial database schema.',
    status: 'Complete',
  },
  {
    phase: 'Phase 3',
    title: 'Accounts and access',
    description:
      'Student registration, JWT sign-in, safe profiles, and role-based authorization.',
    status: 'Complete',
  },
  {
    phase: 'Phase 4A',
    title: 'Academic catalogue',
    description:
      'Branches, semesters, subjects, and safe public repository metadata with admin-only catalogue management.',
    status: 'Complete',
  },
  {
    phase: 'Phase 4B–4C',
    title: 'Uploads and moderation',
    description:
      'Secure uploads, admin review, public viewing, protected downloads, private libraries, and the moderation dashboard.',
    status: 'Complete',
  },
  {
    phase: 'Phase 5A',
    title: 'Text extraction and OCR',
    description:
      'Local PyMuPDF extraction, Tesseract OCR for scans, page-level storage, and owner/admin processing tools.',
    status: 'Complete',
  },
  {
    phase: 'Phase 5B',
    title: 'Search and insights',
    description:
      'Smart search over extracted text, frequently asked analysis, and grounded answer retrieval.',
    status: 'Next',
  },
]

const stack = [
  'React',
  'TypeScript',
  'Vite',
  'Tailwind CSS',
  'FastAPI',
  'SQLite',
]

const workspaceItems: { icon: IconName; label: string; meta: string }[] = [
  { icon: 'papers', label: 'PYQ archive', meta: 'Branch · Semester · Subject' },
  { icon: 'notes', label: 'Notes library', meta: 'Notes · Revision sheets' },
  { icon: 'search', label: 'Smart search', meta: 'Every document, one query' },
  { icon: 'answers', label: 'Answer retrieval', meta: 'Notes + trusted sources' },
]

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden border-b border-white/10">
        <div className="hero-grid pointer-events-none absolute inset-0 -z-10" />
        <div className="hero-glow pointer-events-none absolute inset-0 -z-10" />

        <div className="mx-auto grid max-w-6xl gap-14 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-8 lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              Engineering students&apos; learning platform
            </span>

            <h1 className="mt-6 text-5xl font-semibold tracking-tight text-white sm:text-6xl lg:text-7xl">
              Tech
              <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
                Nexa
              </span>
            </h1>

            <p className="mt-4 text-xl font-medium text-slate-100 sm:text-2xl">
              Smarter Preparation. Stronger Engineering.
            </p>

            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
              TechNexa brings previous year question papers, study notes, and a
              structured academic catalogue into one focused workspace. Browse
              approved resources, then create a student account to upload
              material, keep a private library, and download protected files.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/branches"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
              >
                Browse the catalogue
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white"
              >
                Create your account
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg px-2 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
              >
                Sign in
              </Link>
            </div>

            <ul className="mt-10 flex flex-wrap gap-2" aria-label="Technology stack">
              {stack.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-slate-400"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Workspace preview */}
          <div className="relative">
            <div
              className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-indigo-500/10 blur-2xl"
              aria-hidden="true"
            />
            <div className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur">
              <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Preparation workspace
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    A preview of live and planned modules
                  </p>
                </div>
                <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300">
                  Preview
                </span>
              </div>

              <ul className="divide-y divide-white/5">
                {workspaceItems.map((item) => (
                  <li key={item.label} className="flex items-center gap-3 py-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950 text-cyan-300">
                      <Icon name={item.icon} className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-200">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-slate-400">
                        {item.meta}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              <BackendStatus />

              <p className="mt-3 text-[11px] leading-5 text-slate-400">
                Through Phase 5A, the catalogue, secure uploads, moderation,
                protected downloads, and local text extraction are live.
                Search and insights arrive in Phase 5B.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-cyan-400 uppercase">
              Platform vision
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Built for the way engineers study
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              Every part of TechNexa is designed to shorten the distance between
              a question and a reliable answer.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap */}
      <section id="roadmap" className="scroll-mt-20 border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-cyan-400 uppercase">
              Roadmap
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              A measured path to launch
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              TechNexa is being built in clear phases so the foundation stays
              stable as new capabilities arrive.
            </p>
          </div>

          <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {roadmap.map((item) => {
              const isComplete = item.status === 'Complete'

              return (
                <li
                  key={item.phase}
                  className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                      {item.phase}
                    </span>
                    <span
                      className={
                        isComplete
                          ? 'rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300'
                          : 'rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-400'
                      }
                    >
                      {item.status}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {item.description}
                  </p>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* About */}
      <section id="about" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:px-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-cyan-400 uppercase">
              About TechNexa
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              One focused place to prepare
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              Engineering students collect study material across chats, drives,
              and photocopied notes. TechNexa replaces that scattered process
              with an organized library and search that understands your
              documents.
            </p>
            <p className="mt-4 text-base leading-7 text-slate-400">
              The long-term goal is simple: ask a question, get a grounded
              answer, and see exactly where it came from. Phases 1–5A deliver
              the frontend, API, authentication, academic catalogue, secure
              uploads and moderation, and local page-level text extraction
              that later search and insight features will build on.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <h3 className="text-sm font-semibold text-white">
              Included so far
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              {[
                'React + TypeScript frontend powered by Vite',
                'Tailwind CSS integration and design tokens',
                'FastAPI backend with health endpoints',
                'SQLite database with the initial schema',
                'Student registration and JWT-based sign-in',
                'Role-based authorization with admin-only provisioning',
                'Academic catalogue for branches, semesters, and subjects',
                'Public repository metadata for approved, shared documents',
                'Admin-only catalogue management APIs',
                'Secure PDF, JPG, and PNG uploads with duplicate detection',
                'Admin moderation with preserved history',
                'Public viewing and login-protected downloads',
                'Owner-only private library and contribution tracking',
                'Local PDF text extraction and Tesseract OCR',
                'Responsive homepage with a live API status check',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/10 text-xs text-emerald-300"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-5 text-slate-400">
              Smart search, handwriting recognition, question-frequency
              analysis, answer retrieval, and deployment are intentionally not
              part of Phase 5A.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
