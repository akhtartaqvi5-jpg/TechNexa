import { Link } from 'react-router-dom'
import { buttonClasses } from '../components/buttonStyles'
import { Icon } from '../components/Icons'
import { demoUnavailableMessage } from '../utils/demoMode'

type DemoUnavailablePageProps = {
  feature?: string
}

/**
 * Shown when a visitor reaches an account, upload, or administration route
 * that the demonstration does not provide.
 */
export default function DemoUnavailablePage({
  feature = 'This feature',
}: DemoUnavailablePageProps) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-border bg-surface px-6 py-10 text-center shadow-card">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <Icon name="alert" className="h-6 w-6" />
        </span>
        <p className="mt-5 text-xs font-semibold tracking-[0.16em] text-accent-ink uppercase">
          Read-only demonstration
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink">
          {feature} unavailable
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-muted">
          {demoUnavailableMessage(feature)}
        </p>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-muted">
          You can still browse the catalogue, search subjects and download
          approved sample papers without an account.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/repository"
            className={buttonClasses({ variant: 'primary', size: 'md' })}
          >
            <Icon name="papers" className="h-4 w-4" />
            Browse sample papers
          </Link>
          <Link
            to="/"
            className={buttonClasses({ variant: 'secondary', size: 'md' })}
          >
            Back to home
          </Link>
        </div>
      </div>
    </section>
  )
}
