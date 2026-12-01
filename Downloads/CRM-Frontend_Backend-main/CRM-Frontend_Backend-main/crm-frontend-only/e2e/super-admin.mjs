import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// Mutation tests must be launched by the isolated Spring/MySQL integration test.
const apiBase = process.env.CRM_TEST_API_BASE;
assert.equal(process.env.CRM_ISOLATED_TEST, '1', 'Run through BrowserIntegrationTest; do not target the real CRM database.');
assert.ok(apiBase && new URL(apiBase).hostname === 'localhost' && new URL(apiBase).port !== '8080');
const frontend = process.env.CRM_TEST_FRONTEND || 'http://localhost:3000';
const email = 'owner@example.com', password = 'TestingAdmin@1234';
const browser = await chromium.launch({ channel: process.env.CRM_BROWSER_CHANNEL || 'msedge', headless: true });
const failures = [], errors = [], completed = [];
completed.push = function (...items) { for (const item of items) console.log('PASS: ' + item); return Array.prototype.push.apply(this, items); };
mkdirSync('test-results', { recursive: true });

async function context() {
  const result = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
  await result.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const response = await route.fetch({ url: apiBase + url.pathname.replace(/^\/api/, '') + url.search });
    await route.fulfill({ response });
  });
  result.on('page', page => {
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (new URL(response.url()).pathname.startsWith('/api/') && response.status() >= 400) failures.push({ path: new URL(response.url()).pathname, status: response.status() }); });
    page.setDefaultTimeout(45000);
  });
  return result;
}
const admin = await context(), page = await admin.newPage();
async function ready() {
  await page.getByRole('heading').first().waitFor({ timeout: 60000 });
  await page.waitForFunction(() => !/\bLoading\b/i.test(document.body.innerText), null, { timeout: 60000 });
}
async function go(path) { await page.goto(frontend + path, { waitUntil: 'domcontentloaded', timeout: 60000 }); await ready(); }
async function change(method, path, action) {
  const pending = page.waitForResponse(response => new URL(response.url()).pathname === '/api' + path && response.request().method() === method);
  await action(); const response = await pending;
  assert.ok(response.ok(), method + ' ' + path + ' returned ' + response.status() + ' ' + await response.text());
  return (await response.json()).data;
}
async function api(path) {
  const token = await page.evaluate(() => { const raw = sessionStorage.getItem('blw.accessToken'); try { return JSON.parse(raw); } catch { return raw; } });
  const response = await fetch(apiBase + path, { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(response.status, 200, path); return (await response.json()).data;
}
async function addMaster(type, label, code, name) {
  await go('/settings'); await page.locator('.side-menu').getByRole('button', { name: label, exact: true }).click();
  await page.getByRole('button', { name: 'Add ' + label.toLowerCase(), exact: true }).click();
  const dialog = page.getByRole('dialog'); await dialog.getByLabel('Code', { exact: true }).fill(code); await dialog.getByLabel('Name', { exact: true }).fill(name);
  const rows = await change('POST', '/master/' + type, () => dialog.getByRole('button', { name: 'Save', exact: true }).click());
  await dialog.waitFor({ state: 'hidden' }); return rows.find(row => row.code === code);
}
async function signup(username, name) {
  const user = await context(), signupPage = await user.newPage();
  await signupPage.goto(frontend + '/login', { waitUntil: 'networkidle' }); await signupPage.getByRole('tab', { name: 'Sign Up', exact: true }).click(); await audit?.signupValidation(signupPage);
  await signupPage.getByLabel('Full name', { exact: false }).fill(name); await signupPage.getByLabel('Username', { exact: false }).fill(username);
  await signupPage.getByLabel('Email', { exact: false }).fill(username + '@example.com');
  await signupPage.locator('input[autocomplete="new-password"]').first().fill('SignupTest@1234'); await signupPage.getByLabel('Confirm password', { exact: false }).fill('SignupTest@1234');
  const response = signupPage.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/register' && response.request().method() === 'POST');
  await signupPage.getByRole('button', { name: 'Submit registration', exact: true }).click(); assert.equal((await response).status(), 201);
  await user.close();
}

const audit = process.env.CRM_FULL_AUDIT === '1' ? await (await import('./form-audit.mjs')).createAudit({ page, context, go, change, api, failures }) : null;
try {
  await go('/login'); await audit?.loginValidation(); await page.getByLabel('Username or Email').fill(email); await page.getByLabel('Password', { exact: true }).fill(password);
  await change('POST', '/auth/login', () => page.getByRole('button', { name: 'Sign in', exact: true }).click()); await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
  const me = await api('/auth/me'); assert.equal(me.role, 'SUPER_ADMIN'); completed.push('login and permissions');
  const source = await addMaster('lead-sources', 'Lead sources', 'QA_SOURCE', 'QA Referral');
  // Inactive options remain manageable, while operational dropdowns exclude them.
  await go('/settings');
  await page.locator('.side-menu').getByRole('button', { name: 'Lead sources', exact: true }).click();
  for (const active of [false, true]) {
    const row = page.locator('tr').filter({ hasText: 'QA_SOURCE' });
    await row.getByRole('button', { name: 'Edit', exact: true }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Active', { exact: true }).setChecked(active);
    await change('PUT', '/master/lead-sources/' + source.id, () => form.getByRole('button', { name: 'Save', exact: true }).click());
    await form.waitFor({ state: 'hidden' });
    await go('/settings');
    await page.locator('.side-menu').getByRole('button', { name: 'Lead sources', exact: true }).click();
    await page.locator('tr').filter({ hasText: 'QA_SOURCE' }).getByText(active ? 'Yes' : 'No', { exact: true }).waitFor();
    const meta = await api('/meta/lead-form');
    assert.equal(meta.sources.some(option => option.id === source.id), active);
  }
  completed.push('master deactivation, reload and reactivation');
  const product = await addMaster('loan-products', 'Loan products', 'QA_PRODUCT', 'QA Personal Loan');
  const department = await addMaster('departments', 'Departments', 'QA_DEPARTMENT', 'QA Sales');
  const lender = await addMaster('lenders', 'Lenders', 'QA_LENDER', 'QA Bank');
  const campaign = await addMaster('campaigns', 'Campaigns', 'QA_CAMPAIGN', 'QA Referral Campaign');
  const documentType = await addMaster('document-types', 'Document types', 'QA_IDENTITY', 'QA Identity'); completed.push('master data forms');
  await audit?.masters({source,product,department,lender,campaign,documentType});

  await go('/team/employees'); await page.getByRole('button', { name: 'Add Employee', exact: true }).click();
  const employeeForm = page.locator('#employee-create-form');
  await audit?.employeeValidation(employeeForm);
  for (const [name, value] of Object.entries({ fullName: 'QA Employee', username: 'qa.employee', email: 'qa.employee@example.com', temporaryPassword: 'EmployeeTest@1234' })) await employeeForm.locator(`[name="${name}"]`).fill(value);
  await employeeForm.locator('[name="role"]').selectOption('EMPLOYEE'); await employeeForm.locator('[name="departmentId"]').selectOption(String(department.id));
  const employee = await change('POST', '/employees', () => page.getByRole('button', { name: 'Create employee', exact: true }).click()); await page.getByRole('dialog').waitFor({ state: 'hidden' }); completed.push('employee creation');
  await audit?.employee(employee,department);
  await signup('qa.signup', 'QA Signup'); await go('/team/employees');
  const registration = page.locator('section[aria-label="Employee registration requests"] > .stack > .row').filter({ hasText: 'qa.signup@example.com' });
  assert.equal(await registration.getByRole('combobox').inputValue(), 'EMPLOYEE'); assert.ok(!(await registration.innerText()).includes('Invalid Date'));
  const approved = await change('POST', '/employees/registration-requests/' + (await api('/employees/registration-requests')).find(row => row.username === 'qa.signup').id + '/approve', () => registration.getByRole('button', { name: 'Approve', exact: true }).click()); completed.push('signup and approval');
  await signup('qa.rejected', 'QA Rejected'); await go('/team/employees');
  const rejected = (await api('/employees/registration-requests')).find(row => row.username === 'qa.rejected');
  page.once('dialog', dialog => dialog.accept('Audit rejection reason'));
  await change('POST', '/employees/registration-requests/' + rejected.id + '/reject', () => page.locator('section[aria-label="Employee registration requests"] > .stack > .row').filter({ hasText: 'qa.rejected@example.com' }).getByRole('button', { name: 'Reject', exact: true }).click()); completed.push('registration rejection');

  await go('/leads'); await page.getByRole('button', { name: 'Add Lead', exact: true }).click();
  const drawer = page.locator('.drawer'); await audit?.leadValidation(drawer); await drawer.locator(`[name="ownerId"] option[value="${approved.id}"]`).waitFor({ state: 'attached' });
  for (const [name, value] of Object.entries({ fullName: 'QA Customer', phone: '9876543210', requestedAmount: '100000', tenureMonths: '12', monthlyIncome: '50000', notes: 'QA persisted lead' })) await drawer.locator(`[name="${name}"]`).fill(value);
  for (const [name, value] of Object.entries({ sourceId: source.id, productId: product.id, campaignId: campaign.id, departmentId: department.id, ownerId: employee.id, employmentType: 'SALARIED' })) await drawer.locator(`[name="${name}"]`).selectOption(String(value));
  const lead = await change('POST', '/leads', () => drawer.getByRole('button', { name: 'Create lead', exact: true }).click()); await go('/leads/' + lead.id);
  await page.getByRole('button', { name: 'Start application', exact: true }).waitFor(); completed.push('lead creation and approved-owner dropdown');
  await audit?.lead(lead,{source,product,department,campaign,employee});
  await page.getByRole('button', { name: 'Log call', exact: true }).click();
  let dialog = page.getByRole('dialog'); await audit?.callValidation(dialog); await dialog.locator('[name="outcome"]').selectOption({ index: 1 }); await dialog.locator('[name="durationMin"]').fill('3');
  await change('POST', '/leads/' + lead.id + '/calls', () => dialog.getByRole('button', { name: 'Save call', exact: true }).click()); await dialog.waitFor({ state: 'hidden' }); assert.equal((await api('/leads/' + lead.id)).status, 'CONTACTED'); completed.push('call logging and contact status'); await audit?.callSaved(lead);
  await page.getByRole('button', { name: 'Add follow-up', exact: true }).click(); dialog = page.getByRole('dialog');
  const future = new Date(Date.now() + 7200000), localFuture = new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await dialog.locator('[name="dueAt"]').fill(localFuture); await dialog.locator('.employee-dropdown-trigger').click(); await page.getByRole('option').filter({ hasText: 'Super Administrator' }).click();
  await dialog.locator('[name="note"]').fill('QA Followup');
  const followup = await change('POST', '/leads/' + lead.id + '/follow-ups', () => dialog.getByRole('button', { name: 'Add follow-up', exact: true }).click()); await dialog.waitFor({ state: 'hidden' });
  await go('/follow-ups?tab=pending'); page.once('dialog', dialog => dialog.accept('QA completed'));
  await change('PUT', '/leads/follow-ups/' + followup.id + '/complete', () => page.getByRole('button', { name: 'Complete', exact: true }).click()); completed.push('follow-up creation and completion');
  await audit?.followups(lead,me);
  await go('/leads/' + lead.id); await page.getByRole('button', { name: 'Start application', exact: true }).click(); dialog = page.getByRole('dialog'); await dialog.locator('[name="lenderId"]').selectOption(String(lender.id));
  const application = await change('POST', '/applications', () => dialog.getByRole('button', { name: 'Start application', exact: true }).click()); await go('/applications/' + application.id);
  async function status(next) { await page.getByLabel('Move application to', { exact: true }).selectOption(next); if (next === 'APPROVED') await page.getByLabel('Approved amount', { exact: true }).fill('90000'); await change('PATCH', '/applications/' + application.id + '/status', () => page.getByRole('button', { name: 'Update status', exact: true }).click()); }
  await status('DOCUMENTS_PENDING');
  await audit?.uploadValidation(application,documentType);
  const pdf = Buffer.from('%PDF-1.4\nQA persisted upload\n%%EOF');
  await page.getByLabel('Document type', { exact: true }).selectOption(String(documentType.id)); await page.locator('input[type=file]').setInputFiles({ name: 'qa-identity.pdf', mimeType: 'application/pdf', buffer: pdf });
  await change('POST', '/applications/' + application.id + '/documents', () => page.getByRole('button', { name: 'Upload document', exact: true }).click());
  await audit?.documentRejection(application,documentType,pdf);
  await go('/documents'); const downloadPending = page.waitForEvent('download'); await page.getByRole('button', { name: 'Preview', exact: true }).click(); const download = await downloadPending; assert.deepEqual(readFileSync(await download.path()), pdf);
  const document = (await api('/documents')).content[0]; await change('PATCH', '/documents/' + document.id + '/verify', () => page.getByRole('button', { name: 'Verify', exact: true }).click()); completed.push('real document upload, download and verification');
  await go('/applications/' + application.id); for (const next of ['DOCUMENTS_RECEIVED', 'VERIFICATION_PENDING', 'VERIFICATION_IN_PROGRESS', 'SUBMITTED_TO_LENDER', 'UNDER_REVIEW', 'APPROVED', 'DISBURSED']) await status(next);
  assert.equal((await api('/deals')).totalElements, 1); assert.equal((await api('/customers')).totalElements, 1); assert.equal((await api('/dashboard/admin')).kpis.disbursedAmount, 90000); completed.push('loan processing, customers, deals and dashboard consistency');
  await audit?.application(application,lead);
  await go('/team/targets'); const target = page.locator('tr').filter({ has: page.getByText('QA Employee', { exact: true }) }); await target.getByLabel('Calls target').fill('10'); await target.getByLabel('Conversions target').fill('2');
  await change('PUT', '/employees/' + employee.id + '/target', () => target.getByRole('button', { name: 'Save', exact: true }).click()); completed.push('monthly targets');
  await go('/reports'); await page.locator('.report-filters select').selectOption('leads'); await page.getByText('QA Customer', { exact: true }).waitFor(); const csvPending = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export CSV', exact: true }).click(); const csv = readFileSync(await (await csvPending).path(), 'utf8'); assert.ok(csv.includes('QA Customer') && csv.includes('CONVERTED')); completed.push('database report and CSV export');
  await go('/notifications'); await change('PATCH', '/notifications/read-all', () => page.getByRole('button', { name: 'Mark all read', exact: true }).click()); completed.push('notification read state');
  await go('/audit'); await page.getByLabel('Action', { exact: true }).fill('LEAD_CREATED'); await page.getByRole('button', { name: 'Filter', exact: true }).click(); await ready(); assert.ok((await page.locator('tbody').innerText()).includes('LEAD_CREATED')); completed.push('audit filtering');
  await go('/team/employees/' + employee.id); await change('PATCH', '/employees/' + employee.id + '/status', () => page.getByRole('button', { name: 'Deactivate account', exact: true }).click()); await page.getByRole('button', { name: 'Activate account', exact: true }).waitFor(); await change('PATCH', '/employees/' + employee.id + '/status', () => page.getByRole('button', { name: 'Activate account', exact: true }).click()); completed.push('employee activation');
  await go('/team/employees'); await page.getByRole('button', { name: 'Permanently delete qa.signup', exact: true }).click(); await change('DELETE', '/employees/' + approved.id + '/permanent', () => page.getByRole('dialog').getByRole('button', { name: 'Permanently delete', exact: true }).click()); completed.push('employee deletion');
  const deal = (await api('/deals')).content[0];
  const customer = (await api('/customers')).content[0];
  const checkedRoutes = [];
  for (const route of ['/', '/leads', '/leads/history', '/work-queue', '/duplicates', '/calls', '/follow-ups', '/customers', '/customers/' + customer.id, '/applications', '/applications/pipeline', '/applications/' + application.id, '/documents', '/deals', '/deals/' + deal.id, '/team/employees', '/team/employees/' + employee.id, '/team/workload', '/team/targets', '/attendance/my', '/team/attendance', '/reports', '/notifications', '/audit', '/settings', '/profile', '/leads/' + lead.id]) {
    await go(route);
    await page.waitForLoadState('networkidle');
    await page.locator('.skeleton').first().waitFor({ state: 'hidden' });
    const text = await page.locator('body').innerText();
    assert.ok(!page.url().includes('/login'), 'Unexpected logout on ' + route);
    assert.ok(!/Access denied|Could not load data|Page not found|Invalid Date/.test(text), 'Broken page ' + route + ': ' + text);
    checkedRoutes.push(route);
    console.log('PASS: screen ' + route);
  }
  await audit?.finish({lead,application,employee,source,product,department,lender,campaign,documentType,me});
  completed.push('all ' + checkedRoutes.length + ' Super Admin screens including record details');
  assert.ok((await api('/attendance/my')).length > 0); completed.push('persisted attendance');
  assert.deepEqual(failures, []); assert.deepEqual(errors, []);
  writeFileSync('test-results/super-admin.json', JSON.stringify({ completed, checkedRoutes, failures, errors, leadId: lead.id, applicationId: application.id, employeeId: employee.id }, null, 2));
  console.log('PASS: ' + completed.length + ' frontend/API/database workflow groups.');
} catch (error) {
  writeFileSync('test-results/super-admin-failure.json', JSON.stringify({ completed, failures, errors, message: error.message, url: page.url(), text: (await page.locator('body').innerText()).slice(-9000) }, null, 2));
  await page.screenshot({ path: 'test-results/super-admin-failure.png', fullPage: true });
  throw error;
} finally {
  for (const current of browser.contexts()) await current.unrouteAll({ behavior: 'ignoreErrors' });
  await browser.close();
}
