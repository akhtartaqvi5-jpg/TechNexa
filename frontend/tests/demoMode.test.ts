import test from 'node:test'
import assert from 'node:assert/strict'

import type { RuntimeConfig } from '../src/types/runtimeConfig.ts'
import {
  canGuestDownload,
  demoBuildHint,
  demoUnavailableMessage,
  featureEnabled,
  resolveDemoMode,
} from '../src/utils/demoMode.ts'

const demoConfig: RuntimeConfig = {
  demo_mode: true,
  uploads_enabled: false,
  accounts_enabled: false,
  processing_enabled: false,
  guest_downloads_enabled: true,
}

const normalConfig: RuntimeConfig = {
  demo_mode: false,
  uploads_enabled: true,
  accounts_enabled: true,
  processing_enabled: true,
  guest_downloads_enabled: false,
}

test('demoBuildHint only accepts an explicit true value', () => {
  assert.equal(demoBuildHint('true'), true)
  assert.equal(demoBuildHint(' TRUE '), true)
  assert.equal(demoBuildHint('false'), false)
  assert.equal(demoBuildHint(undefined), false)
  assert.equal(demoBuildHint(''), false)
})

test('resolveDemoMode prefers the backend response over the build hint', () => {
  assert.equal(resolveDemoMode(demoConfig, false), true)
  assert.equal(resolveDemoMode(normalConfig, true), false)
  assert.equal(resolveDemoMode(null, true), true)
  assert.equal(resolveDemoMode(null, false), false)
})

test('featureEnabled uses backend flags when configuration is available', () => {
  assert.equal(featureEnabled(demoConfig, false, 'uploads'), false)
  assert.equal(featureEnabled(demoConfig, false, 'accounts'), false)
  assert.equal(featureEnabled(demoConfig, false, 'processing'), false)
  assert.equal(featureEnabled(demoConfig, false, 'guestDownloads'), true)

  assert.equal(featureEnabled(normalConfig, true, 'uploads'), true)
  assert.equal(featureEnabled(normalConfig, true, 'guestDownloads'), false)
})

test('featureEnabled falls back safely while the backend is unavailable', () => {
  assert.equal(featureEnabled(null, false, 'uploads'), true)
  assert.equal(featureEnabled(null, false, 'accounts'), true)
  assert.equal(featureEnabled(null, false, 'processing'), true)
  assert.equal(featureEnabled(null, false, 'guestDownloads'), false)

  assert.equal(featureEnabled(null, true, 'uploads'), false)
  assert.equal(featureEnabled(null, true, 'accounts'), false)
  assert.equal(featureEnabled(null, true, 'processing'), false)
  assert.equal(featureEnabled(null, true, 'guestDownloads'), true)
})

test('guest downloads require a demo, approved, non-private demo document', () => {
  const base = {
    demoMode: true,
    guestDownloadsEnabled: true,
    isDemoDocument: true,
    isApproved: true,
    isPrivate: false,
  }

  assert.equal(canGuestDownload(base), true)
  assert.equal(canGuestDownload({ ...base, demoMode: false }), false)
  assert.equal(
    canGuestDownload({ ...base, guestDownloadsEnabled: false }),
    false,
  )
  assert.equal(canGuestDownload({ ...base, isDemoDocument: false }), false)
  assert.equal(canGuestDownload({ ...base, isApproved: false }), false)
  assert.equal(canGuestDownload({ ...base, isPrivate: true }), false)
})

test('demoUnavailableMessage names the feature and the read-only scope', () => {
  const message = demoUnavailableMessage('Uploads')
  assert.match(message, /^Uploads is unavailable/)
  assert.match(message, /read-only sample site/)
})
