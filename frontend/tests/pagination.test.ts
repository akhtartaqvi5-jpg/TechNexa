import test from 'node:test'
import assert from 'node:assert/strict'

import { paginationSummary } from '../src/utils/pagination.ts'

test('paginationSummary reports the visible range and controls', () => {
  assert.deepEqual(paginationSummary(2, 45, 20), {
    currentPage: 2,
    pages: 3,
    start: 21,
    end: 40,
    hasPrevious: true,
    hasNext: true,
  })

  assert.deepEqual(paginationSummary(3, 45, 20), {
    currentPage: 3,
    pages: 3,
    start: 41,
    end: 45,
    hasPrevious: true,
    hasNext: false,
  })
})

test('paginationSummary clamps an out-of-range page', () => {
  const summary = paginationSummary(99, 45, 20)

  assert.equal(summary.currentPage, 3)
  assert.equal(summary.hasNext, false)
  assert.equal(summary.start, 41)
  assert.equal(summary.end, 45)
})

test('paginationSummary handles an empty result set', () => {
  assert.deepEqual(paginationSummary(1, 0, 20), {
    currentPage: 1,
    pages: 1,
    start: 0,
    end: 0,
    hasPrevious: false,
    hasNext: false,
  })
})

test('paginationSummary guards against a zero page size', () => {
  const summary = paginationSummary(1, 10, 0)

  assert.equal(summary.pages, 10)
  assert.equal(summary.start, 1)
  assert.equal(summary.end, 1)
})
