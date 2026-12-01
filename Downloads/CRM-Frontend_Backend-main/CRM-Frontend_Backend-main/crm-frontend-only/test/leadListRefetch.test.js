import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { buildQueryParams } from '../src/utils/buildQueryParams.js';
import { assignedDateFilterPatch, leadListIsLoading } from '../src/utils/leadListFilters.js';
import { mergeSearchParams } from '../src/utils/searchParams.js';
import { ROUTES } from '../src/constants/routes.js';

const pageSource = await readFile(
  new URL('../src/pages/leads/LeadListPage.jsx', import.meta.url),
  'utf8'
);

const filterCases = [
  ['From-only', '2026-10-10', '', { assignedFrom: '2026-10-10' }],
  ['To-only', '', '2026-10-17', { assignedTo: '2026-10-17' }],
  ['Combined', '2026-10-10', '2026-10-17', {
    assignedFrom: '2026-10-10',
    assignedTo: '2026-10-17',
  }],
];

for (const [caseName, from, to, expectedDates] of filterCases) {
  test(`${caseName} date Apply updates URL and API parameters and resets page`, () => {
    const current = new URLSearchParams(
      'page=4&status=NEW&assignedFrom=2026-10-01&assignedTo=2026-10-02'
    );
    const updated = mergeSearchParams(current, assignedDateFilterPatch(from, to));
    const queryParams = buildQueryParams(Object.fromEntries(updated));

    assert.equal(updated.get('page'), '0');
    assert.equal(updated.get('status'), 'NEW');
    assert.deepEqual(
      Object.fromEntries([...updated].filter(([key]) => key.startsWith('assigned'))),
      expectedDates
    );
    assert.equal(queryParams.assignedFrom, expectedDates.assignedFrom);
    assert.equal(queryParams.assignedTo, expectedDates.assignedTo);
    assert.match(pageSource, /queryKeys\.leads\.list\(params\)/);
    assert.match(pageSource, /leadApi\.list\(params\)/);
  });
}

test('pagination retains applied date parameters', () => {
  const filtered = mergeSearchParams(
    new URLSearchParams('page=0&assignedFrom=2026-10-10&assignedTo=2026-10-17'),
    { page: 1 },
    { resetPage: false }
  );

  assert.equal(filtered.get('page'), '1');
  assert.equal(filtered.get('assignedFrom'), '2026-10-10');
  assert.equal(filtered.get('assignedTo'), '2026-10-17');
});

test('Clear Filters navigates to the unfiltered leads route', () => {
  assert.equal(ROUTES.LEADS, '/leads');
  assert.match(pageSource, /nav\(ROUTES\.LEADS,\s*\{\s*replace:\s*true\s*\}\)/);
  const cleared = new URL(ROUTES.LEADS, 'https://crm.test/leads?assignedFrom=2026-10-10&page=2');
  assert.equal(cleared.search, '');
});

test('placeholder rows stay hidden until the filtered request settles', () => {
  assert.equal(leadListIsLoading({ isLoading: false, isPlaceholderData: true }), true);
  assert.equal(leadListIsLoading({ isLoading: false, isPlaceholderData: false }), false);
  assert.match(pageSource, /loading=\{leadListIsLoading\(q\)\}/);
});
