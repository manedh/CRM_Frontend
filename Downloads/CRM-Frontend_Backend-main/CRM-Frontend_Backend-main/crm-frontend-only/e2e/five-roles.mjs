import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';

assert.equal(process.env.CRM_ISOLATED_TEST, '1');
const api = process.env.CRM_TEST_API_BASE;
assert.ok(api && new URL(api).hostname === 'localhost' && new URL(api).port !== '8080');
const frontend = process.env.CRM_TEST_FRONTEND || 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.CRM_BROWSER_CHANNEL || 'msedge', headless: true });
mkdirSync('test-results/preferences',{recursive:true});
async function preferences(page,role,paths){
  for(const language of ['hi','mr']){
    await page.getByTestId('language-select').selectOption(language);
    const theme=language==='hi'?'dark':'light';
    if(await page.locator('html').getAttribute('data-theme')!==theme)await page.getByTestId('theme-toggle').click();
    for(const path of paths){await page.goto(frontend+path);await page.waitForLoadState('networkidle');assert.equal(await page.locator('html').getAttribute('lang'),language);assert.equal(await page.locator('html').getAttribute('data-theme'),theme);}
    await page.goto(frontend+'/leads');await page.waitForLoadState('networkidle');
    await page.getByRole('heading',{name:language==='hi'?'लीड':'लीड्स',exact:true}).waitFor();
    if(role!=='QA_AUDITOR'){
      await page.getByRole('button',{name:language==='hi'?'लीड जोड़ें':'लीड जोडा',exact:true}).click();
      const drawer=page.locator('.drawer');await drawer.locator('[name="fullName"]').fill('Language QA Name');
      assert.equal(await drawer.locator('[name="fullName"]').inputValue(),'Language QA Name');
      await drawer.getByRole('button',{name:language==='hi'?'रद्द करें':'रद्द करा',exact:true}).click();
    }
    await page.reload();await page.waitForLoadState('networkidle');
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('crm.uiPreferences')));assert.deepEqual(saved,{language,theme});
    await page.screenshot({path:`test-results/preferences/${role}-${language}-${theme}.png`,fullPage:true,animations:'disabled'});
    const background=await page.locator('body').evaluate(node=>getComputedStyle(node).backgroundColor);assert.equal(background,theme==='dark'?'rgb(12, 20, 32)':'rgb(245, 246, 248)');
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`test-results/preferences/${role}-mobile.png`,fullPage:true,animations:'disabled'});
  for(const id of ['language-select','theme-toggle']){const box=await page.getByTestId(id).boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=390,`${role} mobile ${id}`);}
  await page.setViewportSize({width:1440,height:1000});await page.getByTestId('language-select').selectOption('en');
  if(await page.locator('html').getAttribute('data-theme')!=='light')await page.getByTestId('theme-toggle').click();
  console.log('PASS language/theme persistence and mobile controls '+role);
}
try {
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEADER', 'EMPLOYEE', 'QA_AUDITOR']) {
    const context = await browser.newContext();
    const failures = [];
    await context.route('**/api/**', async route => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith('/api/')) return route.continue();
      const response = await route.fetch({ url: api + url.pathname.replace(/^\/api/, '') + url.search });
      await route.fulfill({ response });
    });
    const page = await context.newPage();
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => { if (new URL(response.url()).pathname.startsWith('/api/') && response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
    await page.goto(frontend + '/login', { waitUntil: 'networkidle' });
    await page.getByLabel('Username or Email').fill(role === 'SUPER_ADMIN' ? 'roles-owner@example.com' : role.toLowerCase() + '@example.com');
    await page.getByLabel(/password/i).first().fill('TestingAdmin@1234');
    await page.getByRole('button', { name: /sign in|log in|login/i }).click();
    await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
    const paths = ['/leads', '/applications', '/documents'];
    if (role !== 'EMPLOYEE') paths.push('/team/employees');
    if (role === 'TEAM_LEADER') paths.push('/team/targets');
    for (const path of paths) {
      await page.goto(frontend + path);
      await page.waitForLoadState('networkidle');
      assert.ok(!/Access denied|Page not found/i.test(await page.locator('body').innerText()), `${role} ${path}`);
    }
    await preferences(page,role,paths);
    if (role === 'EMPLOYEE') {
      await page.goto(frontend + '/profile');
      await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
      await page.getByLabel('Full name', { exact: false }).fill('Employee profile saved');
      await page.getByLabel('Email', { exact: false }).fill('employee.profile@example.com');
      await page.getByLabel('Phone', { exact: true }).fill('bad');
      assert.equal(await page.getByLabel('Phone', { exact: true }).evaluate(input => input.checkValidity()), false);
      await page.getByLabel('Phone', { exact: true }).fill('9876543210');
      const profileSaved = page.waitForResponse(response => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/profile');
      await page.getByRole('button', { name: 'Save changes', exact: true }).click();
      assert.equal((await profileSaved).status(), 200);
      await page.getByRole('status').filter({ hasText: 'Profile saved.' }).waitFor();
      assert.ok((await page.locator('.user-chip').innerText()).includes('Employee profile saved'));
      await page.reload();
      await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
      assert.equal(await page.getByLabel('Full name', { exact: false }).inputValue(), 'Employee profile saved');
      assert.equal(await page.getByLabel('Email', { exact: false }).inputValue(), 'employee.profile@example.com');
      assert.equal(await page.getByLabel('Phone', { exact: true }).inputValue(), '9876543210');
      await page.getByLabel('Full name', { exact: false }).fill('Discarded name');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      assert.ok((await page.locator('.user-chip').innerText()).includes('Employee profile saved'));
      await page.screenshot({path:'test-results/preferences/EMPLOYEE-profile-saved.png',fullPage:true});
      console.log('PASS employee profile save, reload, validation, header update and cancel');
    }
    if (role === 'SUPER_ADMIN') {
      await page.goto(frontend + '/team/employees/' + process.env.CRM_EMPLOYEE_ID);
      await page.getByRole('button', { name: 'Edit employee', exact: true }).click();
      await page.getByLabel('Designation', { exact: true }).fill('Browser verified');
      const saved = page.waitForResponse(response => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/employees/' + process.env.CRM_EMPLOYEE_ID);
      await page.getByRole('button', { name: 'Save employee', exact: true }).click();
      assert.equal((await saved).status(), 200);
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      await page.reload();
      await page.getByText('Browser verified', { exact: true }).waitFor();
    }
    assert.deepEqual(failures, [], role + ' browser errors');
    console.log('PASS ' + role);
    await context.close();
  }
} finally { await browser.close(); }
