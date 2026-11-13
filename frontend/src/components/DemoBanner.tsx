import { Link } from 'react-router-dom'
import { useDemoMode } from '../hooks/useDemoMode'
import { Icon } from './Icons'

/**
 * Site-wide notice for the read-only demonstration.
 *
 * It appears only while demo mode is active. The text deliberately avoids
 * claiming that any visitor action is stored.
 */
export default function DemoBanner() {
  const { demoMode, error } = useDemoMode()

  if (!demoMode) {
    return null
  }

  return (
    <div className="border-b border-accent/30 bg-accent-soft" role="note">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Icon
          name="alert"
          className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink"
        />
        <p className="text-xs leading-5 text-accent-ink sm:text-sm">
          <span className="font-semibold">Read-only demonstration.</span> The
          sample papers are synthetic. Accounts, uploads, private libraries and
          document processing are disabled, and nothing you do is stored
          permanently.{' '}
          <Link
            to="/repository"
            className="rounded font-semibold underline decoration-1 underline-offset-2 hover:text-ink"
          >
            Browse the sample papers
          </Link>
          .
          {error && (
            <>
              {' '}
              Runtime configuration is temporarily unavailable, so some actions
              may still be rejected.
            </>
          )}
        </p>
      </div>
    </div>
  )
}
