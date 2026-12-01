import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const properties = readFileSync(new URL('../../backend/.local.properties', import.meta.url), 'utf8');
const email = properties.match(/^crm\.bootstrap\.email=(.*)$/m)[1].trim();
const password = properties.match(/^crm\.bootstrap\.password=(.*)$/m)[1].trim();
mkdirSync('test-results', { recursive: true });
const browser = await chromium.launch({ channel: process.env.CRM_BROWSER_CHANNEL || 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const failures = [], runtimeErrors = [], checked = [];
page.on('response', response => {
  if (response.url().includes('/api/') && response.status() >= 400) failures.push({ url: response.url(), status: response.status() });
});
page.on('pageerror', error => runtimeErrors.push(error.message));
try {
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  assert.ok(!(await page.locator('body').innerText()).includes('Mock mode'));
  await page.getByLabel('Username or Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !/\bLoading\b/i.test(document.body.innerText), null, { timeout: 30000 });
  await page.screenshot({ path: 'test-results/live-dashboard.png', fullPage: true });
  for (const route of ['/leads', '/leads/history', '/work-queue', '/duplicates', '/calls', '/follow-ups', '/customers', '/applications', '/applications/pipeline', '/documents', '/deals', '/team/employees', '/team/workload', '/team/targets', '/attendance/my', '/team/attendance', '/reports', '/notifications', '/audit', '/settings', '/profile']) {
    await page.goto('http://localhost:3000' + route, { waitUntil: 'networkidle' });
    await page.getByRole('heading').first().waitFor({ timeout: 60000 });
    await page.waitForFunction(() => !/\bLoading\b/i.test(document.body.innerText), null, { timeout: 60000 });
    assert.ok(!page.url().includes('/login'), 'Unexpected logout on ' + route);
    assert.ok(!(await page.locator('body').innerText()).includes('Access denied'), 'Blocked route ' + route);
    checked.push(route); console.log('PASS: ' + route);
  }
  writeFileSync('test-results/live-browser-result.json', JSON.stringify({ checked, failures, runtimeErrors }, null, 2));
  assert.deepEqual(failures, []); assert.deepEqual(runtimeErrors, []);
  console.log('PASS: Super Admin login and ' + checked.length + ' live screens; no API or runtime errors.');
} catch (error) {
  console.log(JSON.stringify({ checked, failures, runtimeErrors, pageText: (await page.locator('body').innerText()).slice(-7000) }, null, 2));
  throw error;
} finally { await browser.close(); }
