import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { LEAD_STATUS } from '../src/constants/leadStatuses.js';
import { buildQueryParams } from '../src/utils/buildQueryParams.js';
import { mergeSearchParams } from '../src/utils/searchParams.js';

const pageSource = await readFile(
  new URL('../src/pages/leads/LeadHistoryPage.jsx', import.meta.url),
  'utf8'
);

test('each supported history status is sent canonically and resets pagination', () => {
  const current = new URLSearchParams('page=3&search=customer&closedFrom=2026-10-01');

  for (const status of Object.keys(LEAD_STATUS)) {
    const updated = mergeSearchParams(current, { status });
    const request = buildQueryParams(Object.fromEntries(updated));

    assert.equal(updated.has('page'), false);
    assert.equal(updated.get('search'), 'customer');
    assert.equal(updated.get('closedFrom'), '2026-10-01');
    assert.equal(request.status, status);
  }
});

test('All removes the status parameter while retaining other filters', () => {
  const updated = mergeSearchParams(
    new URLSearchParams('page=2&status=INTERESTED&closedTo=2026-10-18'),
    { status: '' }
  );

  assert.equal(updated.has('status'), false);
  assert.equal(updated.has('page'), false);
  assert.equal(buildQueryParams(Object.fromEntries(updated)).closedTo, '2026-10-18');
});

test('search survives filter changes and is serialized to the Lead History request', () => {
  const updated = mergeSearchParams(
    new URLSearchParams('page=2&status=INTERESTED'),
    { search: 'lead-20642' }
  );
  const request = buildQueryParams(Object.fromEntries(updated));

  assert.equal(updated.has('page'), false);
  assert.equal(request.search, 'lead-20642');
  assert.equal(request.status, 'INTERESTED');
  assert.match(pageSource, /search: params\.search \|\| ''/);
  assert.match(pageSource, /queryKeys\.leads\.closedHistory\(filters\)/);
  assert.match(pageSource, /leadApi\.closedHistory\(filters\)/);
});

test('history filters always refetch and cached rows/counts are hidden until settled', () => {
  assert.match(pageSource, /queryKeys\.leads\.closedHistory\(filters\)/);
  assert.match(pageSource, /leadApi\.closedHistory\(filters\)/);
  assert.match(pageSource, /staleTime:\s*0/);
  assert.match(pageSource, /const page = query\.isFetching/);
  assert.match(pageSource, /loading=\{query\.isFetching\}/);
});
