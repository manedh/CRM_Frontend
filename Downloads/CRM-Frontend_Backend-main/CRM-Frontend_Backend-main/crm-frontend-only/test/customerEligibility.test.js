import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { mergeSearchParams } from '../src/utils/searchParams.js';

const pageSource = await readFile(new URL('../src/pages/customers/CustomerListPage.jsx', import.meta.url), 'utf8');
const apiSource = await readFile(new URL('../src/api/customerApi.js', import.meta.url), 'utf8');
const leadFormSource = await readFile(new URL('../src/components/leads/NewLeadDrawer.jsx', import.meta.url), 'utf8');

test('customer search resets pagination and preserves server-side filter state', () => {
  const updated = mergeSearchParams(new URLSearchParams('page=3&size=50'), { search: 'CUST-42' });
  assert.equal(updated.has('page'), false);
  assert.equal(updated.get('size'), '50');
  assert.equal(updated.get('search'), 'CUST-42');
  assert.match(pageSource, /queryKeys\.customers\.list\(filters\)/);
  assert.match(pageSource, /customerApi\.list\(filters\)/);
  assert.match(pageSource, /pageData\.totalElements/);
  assert.match(pageSource, /onSize=\{setSize\}/);
});

test('Customer Module and lead customer lookup use separate backend eligibility paths', () => {
  assert.match(apiSource, /client\.get\('\/customers',\s*\{\s*params\s*\}\)/);
  assert.match(apiSource, /client\.get\('\/customers\/search'/);
  assert.match(apiSource, /client\.get\('\/customers\/lead-search'/);
  assert.match(leadFormSource, /customerApi\.searchForLead\(query\)/);
});
