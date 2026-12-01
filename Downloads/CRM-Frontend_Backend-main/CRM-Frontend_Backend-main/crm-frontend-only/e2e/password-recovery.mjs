import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
assert.equal(process.env.CRM_ISOLATED_TEST, '1');
const api = process.env.CRM_TEST_API_BASE;
assert.ok(api && new URL(api).hostname === 'localhost' && new URL(api).port !== '8080');
const browser = await chromium.launch({ channel: process.env.CRM_BROWSER_CHANNEL || 'chrome', headless: true });
try {
  const context = await browser.newContext();
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const response = await route.fetch({ url: api + url.pathname.replace(/^\/api/, '') + url.search });
    await route.fulfill({ response });
  });
  const page = await context.newPage();
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.CRM_TEST_FRONTEND || 'http://localhost:3000');
  await page.getByRole('button', { name: 'Forgot password?', exact: true }).click();
  await page.getByLabel('Registered email', { exact: false }).fill('employee@example.com');
  await page.getByRole('button', { name: 'Send OTP', exact: true }).click();
  await page.getByLabel('Email OTP', { exact: false }).fill(process.env.CRM_RESET_OTP);
  await page.getByRole('button', { name: 'Verify OTP', exact: true }).click();
  await page.getByLabel('New password', { exact: false }).first().fill('BrowserRecovered@1234');
  await page.getByLabel('Confirm new password', { exact: false }).fill('BrowserRecovered@1234');
  await page.getByRole('button', { name: 'Reset password', exact: true }).click();
  await page.getByText('Password reset successfully. Sign in with your new password.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Back to sign in', exact: true }).click();
  async function login(password) {
    await page.getByLabel('Username or Email', { exact: false }).fill('employee@example.com');
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
  }
  await login('BrowserRecovered@1234');
  await page.goto((process.env.CRM_TEST_FRONTEND || 'http://localhost:3000') + '/profile');
  await page.getByLabel('Current password', { exact: false }).fill('BrowserRecovered@1234');
  await page.getByLabel('New password', { exact: false }).first().fill('BrowserChanged@1234');
  await page.getByLabel('Confirm new password', { exact: false }).fill('BrowserChanged@1234');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  await login('BrowserChanged@1234');
  assert.deepEqual(errors, []);
  console.log('PASS browser email OTP verification, password reset, role dashboard, profile password change and re-login.');
} finally { await browser.close(); }
