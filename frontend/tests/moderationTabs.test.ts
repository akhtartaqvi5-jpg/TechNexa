import test from 'node:test'
import assert from 'node:assert/strict'

import {
  MODERATION_TABS,
  isModerationTab,
  moderationTabConfig,
} from '../src/utils/moderationTabs.ts'

test('admin moderation exposes every supported document status', () => {
  assert.deepEqual(
    MODERATION_TABS.map((tab) => tab.status),
    ['pending', 'approved', 'rejected', 'removed'],
  )
})

test('admin moderation tab identifiers are unique and resolvable', () => {
  const ids = MODERATION_TABS.map((tab) => tab.id)
  assert.equal(new Set(ids).size, ids.length)

  for (const id of ids) {
    assert.equal(moderationTabConfig(id).id, id)
    assert.equal(isModerationTab(id), true)
  }
})

test('admin moderation rejects unknown tab identifiers', () => {
  assert.equal(isModerationTab('pending'), true)
  assert.equal(isModerationTab('archived'), false)
  assert.equal(isModerationTab(null), false)
})

test('each admin tab has clear empty-state copy', () => {
  for (const tab of MODERATION_TABS) {
    assert.ok(tab.label.length > 0)
    assert.ok(tab.heading.length > 0)
    assert.ok(tab.emptyTitle.length > 0)
    assert.ok(tab.emptyDescription.length > 0)
  }
})
