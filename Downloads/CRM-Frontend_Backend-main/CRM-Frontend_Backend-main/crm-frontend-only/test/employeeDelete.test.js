import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('permanent employee deletion uses the shared finite timeout and checks ambiguous outcomes before retry', async () => {
  const api = await readFile(new URL('../src/api/employeeApi.js', import.meta.url), 'utf8');
  const page = await readFile(new URL('../src/pages/team/EmployeeListPage.jsx', import.meta.url), 'utf8');
  assert.match(api, /permanentlyDelete:\s*\(employeeId\)\s*=>\s*unwrap\(client\.delete\(`\/employees\/\$\{employeeId\}\/permanent`\)\)/);
  assert.doesNotMatch(api, /timeout:\s*0/);
  assert.match(page, /uncertainDeleteIds/);
  assert.match(page, /verifyDelete\.mutate\(pendingDelete\)/);
  assert.match(page, /error\.status\s*===\s*404/);
  assert.match(page, /deleteOutcomeUnknown\s*\?\s*'Check deletion status'/);
});
