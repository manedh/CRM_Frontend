import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('bulk archive is exposed as a confirmed Super Admin action and refreshes customer data', async () => {
  const page = await readFile(new URL('../src/pages/customers/CustomerListPage.jsx', import.meta.url), 'utf8');
  const api = await readFile(new URL('../src/api/customerApi.js', import.meta.url), 'utf8');
  assert.match(page, /user\?\.role[^\n]*SUPER_ADMIN/);
  assert.match(page, /title="Archive all existing customers\?"/);
  assert.match(page, /onConfirm=\{\(\) => archive\.mutate\(\)\}/);
  assert.match(page, /queryKeys\.customers\.all/);
  assert.match(api, /post\('\/customers\/archive-existing', \{ confirmed: true \}\)/);
});
