import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import BranchQuickStart from '../components/home/BranchQuickStart'
import HomeSearchResults from '../components/home/HomeSearchResults'
import { Icon } from '../components/Icons'
import type { IconName } from '../components/Icons'
import SearchField from '../components/SearchField'
import { buttonClasses } from '../components/buttonStyles'
import { useAuth } from '../hooks/useAuth'
import { useDemoMode } from '../hooks/useDemoMode'

type ResourceCard = {
  to: string
  icon: IconName
  title: string
  description: string
  tone: 'accent' | 'brand' | 'info' | 'plum'
}

const resourceCards: ResourceCard[] = [
  {
    to: '/repository?document_type=pyq',
    icon: 'papers',
    title: 'Previous-year papers',
    description:
      'Practise with question papers organised by branch, semester and subject, with exam years clearly labelled.',
    tone: 'accent',
  },
  {
    to: '/repository?document_type=notes',
    icon: 'notes',
    title: 'Study notes',
    description:
      'Find notes, reference sheets and assignments shared by students who have already studied the subject.',
    tone: 'brand',
  },
  {
    to: '/branches',
    icon: 'branch',
    title: 'Browse by subject',
    description:
      'Start from your branch and semester to see the subjects in your course and the material attached to each one.',
    tone: 'info',
  },
  {
    to: '/repository',
    icon: 'bookOpen',
    title: 'The whole repository',
    description:
      'See every approved resource in one place, then narrow the list by branch, semester, type or exam year.',
    tone: 'plum',
  },
]

const toneStyles: Record<ResourceCard['tone'], string> = {
  accent: 'border-accent/30 bg-accent-soft text-accent-ink',
  brand: 'border-brand/20 bg-brand-soft text-brand-strong',
  info: 'border-info/25 bg-info-soft text-info',
  plum: 'border-plum/25 bg-plum-soft text-plum',
}

const standardSteps: {
  title: string
  description: string
  to: string
  action: string
}[] = [
  {
    title: 'Find your subject',
    description:
      'Browse the catalogue by branch and semester, or search for a subject name or code such as CS301.',
    to: '/branches',
    action: 'Browse the catalogue',
  },
  {
    title: 'Prepare with real material',
    description:
      'Open previous-year papers and notes, then download what you need with a free student account.',
    to: '/repository',
    action: 'Open the repository',
  },
  {
    title: 'Share what helped you',
    description:
      'Upload your own notes or question papers. Shared files are reviewed before they appear publicly.',
    to: '/upload',
    action: 'Share a resource',
  },
]

const demoSteps: typeof standardSteps = [
  standardSteps[0],
  {
    title: 'Open a sample paper',
    description:
      'Preview or download an approved synthetic previous-year paper without an account. No sign-in is required in the demonstration.',
    to: '/repository',
    action: 'Open the repository',
  },
  {
    title: 'Explore the catalogue',
    description:
      'Browse three branches and six subjects to see how material is organised by branch, semester and subject.',
    to: '/branches',
    action: 'Browse the catalogue',
  },
]

export default function HomePage() {
  const { user, status } = useAuth()
  const { demoMode } = useDemoMode()
  const isAuthenticated = status === 'authenticated' && Boolean(user)
  const steps = demoMode ? demoSteps : standardSteps

  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<{ query: string; id: number } | null>(
    null,
  )
  const [queryError, setQueryError] = useState<string | null>(null)

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = query.trim()

    if (next.length < 2) {
      setQueryError('Enter at least two characters to search.')
      setSearch(null)
      return
    }

    setQueryError(null)
    setSearch({ query: next, id: Date.now() })
  }

  const handleClear = () => {
    setQuery('')
    setQueryError(null)
    setSearch(null)
  }

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-border">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:px-8 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-medium text-brand-strong">
              <span
                className="h-1.5 w-1.5 rounded-full bg-brand-strong"
                aria-hidden="true"
              />
              For engineering students
            </p>

            <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Your engineering journey,{' '}
              <span className="text-brand-strong">better prepared.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted sm:text-lg">
              Find previous-year papers, study notes and academic resources
              shared by engineering students &mdash; organised by branch,
              semester and subject.
            </p>

            <div className="mt-7 max-w-2xl">
              <SearchField
                id="home-search"
                label="Search subjects and study resources"
                value={query}
                onValueChange={(value) => {
                  setQuery(value)
                  if (queryError) {
                    setQueryError(null)
                  }
                }}
                onSubmit={handleSearch}
                onClear={handleClear}
                placeholder="Search subjects, codes or document titles"
                submitLabel="Search"
              />
              {queryError ? (
                <p className="mt-2 text-xs font-medium text-danger" role="alert">
                  {queryError}
                </p>
              ) : (
                <p className="mt-2 text-xs leading-5 text-ink-muted">
                  Searches subject names and codes, and document titles.
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/repository"
                className={buttonClasses({ variant: 'primary', size: 'lg' })}
              >
                Browse resources
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
              {demoMode ? (
                <Link
                  to="/branches"
                  className={buttonClasses({ variant: 'secondary', size: 'lg' })}
                >
                  <Icon name="branch" className="h-4 w-4" />
                  Browse the catalogue
                </Link>
              ) : (
                <Link
                  to="/upload"
                  className={buttonClasses({ variant: 'secondary', size: 'lg' })}
                >
                  <Icon name="upload" className="h-4 w-4" />
                  Share a resource
                </Link>
              )}
            </div>

            <p className="mt-4 text-xs leading-5 text-ink-muted">
              {demoMode
                ? 'Read-only demonstration. The sample papers are synthetic, and approved downloads do not require an account.'
                : 'Free student accounts. Shared uploads are reviewed before they appear publicly.'}
            </p>
          </div>

          <BranchQuickStart />
        </div>
      </section>

      {search && (
        <HomeSearchResults key={search.id} query={search.query} />
      )}

      <section aria-labelledby="explore-heading" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-brand-strong uppercase">
              Explore the library
            </p>
            <h2
              id="explore-heading"
              className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              Find the material you need
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              Start with a paper, a set of notes, or your own branch. Every
              resource is organised so you spend less time searching and more
              time studying.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {resourceCards.map((card) => (
              <Link
                key={card.title}
                to={card.to}
                className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/45 hover:shadow-raised focus-visible:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${toneStyles[card.tone]}`}
                  aria-hidden="true"
                >
                  <Icon name={card.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-ink transition-colors group-hover:text-brand-strong">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink-muted">
                  {card.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong">
                  Browse
                  <Icon
                    name="arrow"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="scroll-mt-20 border-b border-border bg-surface-muted/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-brand-strong uppercase">
              How TechNexa helps
            </p>
            <h2
              id="how-heading"
              className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              From a question to the right material
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              TechNexa keeps the useful part of studying together: finding the
              right paper, reading it, and passing on what you have learned.
            </p>
          </div>

          <ol className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-card"
              >
                <span
                  className="font-serif text-3xl font-semibold text-brand/80"
                  aria-hidden="true"
                >
                  0{index + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-ink">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink-muted">
                  {step.description}
                </p>
                <Link
                  to={step.to}
                  className="group mt-5 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-brand-strong transition-colors hover:text-brand"
                >
                  {step.action}
                  <Icon
                    name="arrow"
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="contribute-heading" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          {demoMode ? (
            <div className="rounded-3xl border border-accent/30 bg-accent-soft p-6 sm:p-10">
              <p className="text-xs font-semibold tracking-[0.18em] text-accent-ink uppercase">
                About this demonstration
              </p>
              <h2
                id="contribute-heading"
                className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
              >
                A read-only sample of the TechNexa library.
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-ink-muted">
                This deployment exists to demonstrate browsing, search, preview
                and download. The eight sample papers are synthetic, accounts
                and uploads are disabled, and visitor activity is not stored
                permanently.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/repository"
                  className={buttonClasses({ variant: 'primary', size: 'lg' })}
                >
                  <Icon name="papers" className="h-4 w-4" />
                  Browse sample papers
                </Link>
                <Link
                  to="/branches"
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'lg',
                  })}
                >
                  <Icon name="branch" className="h-4 w-4" />
                  Explore the catalogue
                </Link>
              </div>
            </div>
          ) : (
          <div className="rounded-3xl border border-accent/30 bg-accent-soft p-6 sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-accent-ink uppercase">
                Contribute
              </p>
              <h2
                id="contribute-heading"
                className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
              >
                Your notes could help the next student.
              </h2>
              <p className="mt-4 text-base leading-7 text-ink-muted">
                Upload a PDF, JPG or PNG. Keep it private in your library, or
                share it for review so other students can find it once it is
                approved.
              </p>
              <ul className="mt-5 grid gap-2 text-sm text-ink-muted sm:grid-cols-2">
                <li className="flex items-start gap-2">
                  <Icon
                    name="check"
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  />
                  Shared uploads are reviewed
                </li>
                <li className="flex items-start gap-2">
                  <Icon
                    name="check"
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  />
                  Private files stay yours
                </li>
                <li className="flex items-start gap-2">
                  <Icon
                    name="check"
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  />
                  Track your contributions
                </li>
                <li className="flex items-start gap-2">
                  <Icon
                    name="check"
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  />
                  Download approved resources
                </li>
              </ul>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0 lg:flex-col">
              <Link
                to="/upload"
                className={buttonClasses({ variant: 'primary', size: 'lg' })}
              >
                <Icon name="upload" className="h-4 w-4" />
                Share a resource
              </Link>
              {isAuthenticated ? (
                <Link
                  to="/my-contributions"
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'lg',
                  })}
                >
                  View my contributions
                </Link>
              ) : (
                <Link
                  to="/register"
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'lg',
                  })}
                >
                  Create a student account
                </Link>
              )}
            </div>
          </div>
          )}
        </div>
      </section>

      <section id="about" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:px-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-brand-strong uppercase">
              About TechNexa
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Why TechNexa exists
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              Engineering students collect notes and question papers across
              chats, drives and photocopies. TechNexa brings that material into
              one organised library so it is easier to find, easier to trust and
              easier to pass on.
            </p>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              {demoMode
                ? 'In this demonstration you can browse the catalogue, search, preview and download synthetic sample papers. Accounts, uploads and private libraries are disabled.'
                : 'Browse by branch and semester, search for a subject or a document title, and download what you need with a free student account. When you have something useful, upload it so the next student can find it too.'}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
            <h3 className="text-sm font-semibold text-ink">
              What you can do today
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-ink-muted">
              {(demoMode
                ? [
                    'Browse three branches and six subjects',
                    'Search subject names, codes and document titles',
                    'Preview approved synthetic sample papers',
                    'Download sample papers without an account',
                  ]
                : [
                    'Browse branches, semesters and subjects',
                    'Search subject names, codes and document titles',
                    'Read approved papers and notes in the repository',
                    'Download shared resources with a student account',
                    'Upload resources and keep a private library',
                  ]
              ).map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"
                    aria-hidden="true"
                  >
                    <Icon name="check" className="h-3 w-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
