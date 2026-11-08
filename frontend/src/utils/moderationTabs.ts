import type { DocumentStatus } from '../types/documents'

export type ModerationTab = 'pending' | 'approved' | 'rejected' | 'removed'

export type ModerationTabConfig = {
  id: ModerationTab
  label: string
  status: DocumentStatus
  heading: string
  emptyTitle: string
  emptyDescription: string
}

export const MODERATION_TABS: ModerationTabConfig[] = [
  {
    id: 'pending',
    label: 'Pending review',
    status: 'pending',
    heading: 'Waiting for review',
    emptyTitle: 'No pending uploads',
    emptyDescription: 'New shared uploads will appear here for review.',
  },
  {
    id: 'approved',
    label: 'Approved',
    status: 'approved',
    heading: 'Approved documents',
    emptyTitle: 'No approved documents',
    emptyDescription:
      'Approved shared documents appear here so they can be removed if needed.',
  },
  {
    id: 'rejected',
    label: 'Rejected',
    status: 'rejected',
    heading: 'Rejected documents',
    emptyTitle: 'No rejected documents',
    emptyDescription:
      'Uploads rejected with a reason appear here for reference.',
  },
  {
    id: 'removed',
    label: 'Removed',
    status: 'removed',
    heading: 'Removed documents',
    emptyTitle: 'No removed documents',
    emptyDescription:
      'Approved documents removed from the public repository appear here.',
  },
]

export function moderationTabConfig(tab: ModerationTab): ModerationTabConfig {
  return (
    MODERATION_TABS.find((candidate) => candidate.id === tab) ??
    MODERATION_TABS[0]
  )
}

export function isModerationTab(value: string | null): value is ModerationTab {
  return (
    value !== null &&
    MODERATION_TABS.some((candidate) => candidate.id === value)
  )
}
