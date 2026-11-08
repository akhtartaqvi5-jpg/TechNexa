import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildRepositorySearchUrl,
  buildSubjectSearchUrl,
  pageParam,
  readDocumentType,
  readExamYear,
  readPage,
  readPositiveInt,
  readRepositoryState,
  readSearchQuery,
  readSubjectState,
  withParamUpdates,
} from '../src/utils/searchParams.ts'

test('readPage accepts positive integers and falls back safely', () => {
  assert.equal(readPage('3'), 3)
  assert.equal(readPage(null), 1)
  assert.equal(readPage('0'), 1)
  assert.equal(readPage('-2'), 1)
  assert.equal(readPage('abc'), 1)
  assert.equal(readPage('2.5'), 1)
})

test('readPositiveInt discards invalid filter identifiers', () => {
  assert.equal(readPositiveInt('12'), '12')
  assert.equal(readPositiveInt('0'), '')
  assert.equal(readPositiveInt('abc'), '')
  assert.equal(readPositiveInt(null), '')
})

test('readDocumentType only accepts supported document types', () => {
  assert.equal(readDocumentType('pyq'), 'pyq')
  assert.equal(readDocumentType('notes'), 'notes')
  assert.equal(readDocumentType('video'), '')
  assert.equal(readDocumentType(null), '')
})

test('readExamYear only accepts the supported range', () => {
  assert.equal(readExamYear('2025'), '2025')
  assert.equal(readExamYear('1899'), '')
  assert.equal(readExamYear('2101'), '')
  assert.equal(readExamYear('20x5'), '')
  assert.equal(readExamYear(null), '')
})

test('readSearchQuery trims and bounds the query', () => {
  assert.equal(readSearchQuery('  data structures  '), 'data structures')
  assert.equal(readSearchQuery('abcdef', 3), 'abc')
  assert.equal(readSearchQuery(null), '')
})

test('readRepositoryState sanitises every URL filter', () => {
  const state = readRepositoryState(
    new URLSearchParams(
      'branch_id=2&semester_id=bad&subject_id=-1&document_type=notes&exam_year=2024&q=%20data%20&page=4',
    ),
  )

  assert.deepEqual(state, {
    branchId: '2',
    semesterId: '',
    subjectId: '',
    documentType: 'notes',
    examYear: '2024',
    q: 'data',
    page: 4,
  })
})

test('withParamUpdates sets, removes, and preserves unrelated params', () => {
  const current = new URLSearchParams('q=old&page=3&branch_id=1')

  const updated = withParamUpdates(
    current,
    { q: 'new', branch_id: null, document_type: 'pyq' },
    { resetPage: true },
  )

  assert.equal(updated.get('q'), 'new')
  assert.equal(updated.get('branch_id'), null)
  assert.equal(updated.get('document_type'), 'pyq')
  assert.equal(updated.get('page'), null)
})

test('withParamUpdates can keep the current page', () => {
  const current = new URLSearchParams('q=data&page=3')
  const updated = withParamUpdates(current, { page: '2' }, { resetPage: false })

  assert.equal(updated.get('page'), '2')
  assert.equal(updated.get('q'), 'data')
})

test('readSubjectState reads the search query and page', () => {
  const state = readSubjectState(
    new URLSearchParams('q=%20networks%20&page=2'),
  )

  assert.deepEqual(state, { q: 'networks', page: 2 })
  assert.deepEqual(readSubjectState(new URLSearchParams('page=-4')), {
    q: '',
    page: 1,
  })
})

test('pageParam omits page 1 and keeps later pages', () => {
  assert.equal(pageParam(1), null)
  assert.equal(pageParam(2), '2')
})

test('search result links distinguish subjects from documents', () => {
  assert.equal(
    buildSubjectSearchUrl('data structures'),
    '/subjects?q=data+structures',
  )
  assert.equal(
    buildRepositorySearchUrl('data structures'),
    '/repository?q=data+structures',
  )
  assert.equal(buildSubjectSearchUrl('  '), '/subjects')
  assert.equal(buildRepositorySearchUrl(''), '/repository')
})
