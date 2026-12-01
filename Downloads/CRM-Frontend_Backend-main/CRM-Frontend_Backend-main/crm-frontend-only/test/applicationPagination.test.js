import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the applications list requests server pages while the pipeline keeps its all-rows contract', async () => {
  const api = await readFile(new URL('../src/api/applicationApi.js', import.meta.url), 'utf8');
  const list = await readFile(new URL('../src/pages/applications/ApplicationListPage.jsx', import.meta.url), 'utf8');
  const pipeline = await readFile(new URL('../src/pages/applications/ApplicationPipelinePage.jsx', import.meta.url), 'utf8');

  assert.match(api, /filters\.page\s*!=\s*null\s*\|\|\s*filters\.size\s*!=\s*null/);
  assert.match(api, /client\.get\('\/applications\/page',\s*\{\s*params:\s*filters\s*\}\)/);
  assert.match(list, /assignedToMe,\s*page,\s*size/);
  assert.match(list, /query\.data\s*\|\|\s*\{\s*content:/);
  assert.match(list, /useEffect\(\(\)\s*=>\s*setPage\(0\),\s*\[status,\s*assignedToMe\]\)/);
  assert.match(pipeline, /queryFn:\s*\(\)\s*=>\s*applicationApi\.list\(\)/);
});
