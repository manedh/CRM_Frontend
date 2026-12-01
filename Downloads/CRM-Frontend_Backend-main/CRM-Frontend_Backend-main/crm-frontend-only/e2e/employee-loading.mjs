import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
// Isolated UI regression. Every API is mocked; no live CRM writes.
const base='http://127.0.0.1:5175';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5175','--strictPort'],{windowsHide:true,stdio:'ignore'});
let browser;
try {
 for(let i=0;;i++) {try {if((await fetch(base)).ok)break;}catch{} if(i>100)throw Error('Test frontend did not start');await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext();
 await context.addInitScript(()=>sessionStorage.setItem('blw.accessToken',JSON.stringify('isolated-ui-test')));
 let release;const pending=new Promise(r=>{release=r;});let calls=0;
 await context.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname; if(!path.startsWith('/api/'))return route.continue();
  const send=data=>route.fulfill({json:{success:true,data}});
  if(path==='/api/auth/me')return send({id:1,username:'testadmin',name:'Test Admin',role:'SUPER_ADMIN',permissions:['EMPLOYEE_VIEW','EMPLOYEE_MANAGE']});
  if(path==='/api/employees')return send([{id:7,employeeCode:'EMP-7',username:'testemployee',fullName:'Loading Test Employee',email:'employee@example.test',role:'EMPLOYEE',active:true}]);
  if(path==='/api/dashboard/team/workload'){
   if(++calls===1){await pending;return route.fulfill({status:503,json:{success:false,message:'Test workload failure'}});}
   return send([{employee:{id:7},assignedLeads:17,dueToday:2,overdue:1,slaBreached:0,callsToday:8}]);
  }
  return send([]);
 });
 const page=await context.newPage();page.on('pageerror',e=>console.log('PAGE ERROR',e.message));page.setDefaultTimeout(10000);await page.goto(base+'/team/employees');
 const employee=page.getByRole('cell',{name:'Loading Test Employee',exact:true});
 await employee.waitFor().catch(async error=>{ console.log(await page.locator('body').innerText());throw error; });await page.getByRole('status').filter({hasText:'Loading workload metrics...'}).waitFor();assert.equal(calls,1);
 release();await page.getByRole('alert').filter({hasText:'Workload metrics could not be loaded.'}).waitFor();assert.equal(await employee.count(),1);
 await page.getByRole('button',{name:'Retry workload',exact:true}).click();await page.getByRole('cell',{name:'17',exact:true}).waitFor();assert.equal(calls,2);
 console.log('PASS employee rows visible during pending/failed workload; retry loads metrics. Mocked APIs, no live writes.');
}finally{if(browser)await browser.close();server.kill();}
