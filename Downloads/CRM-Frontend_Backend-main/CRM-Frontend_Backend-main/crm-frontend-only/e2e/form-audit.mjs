import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

export async function createAudit({page,context,go,change,api,failures}) {
  const root='test-results/form-audit', run=Date.now();
  mkdirSync(root+'/checkpoints',{recursive:true});
  const checks=[],inventory=[],bugs=[];let sequence=0;
  const localFuture=(hours=48)=>{const date=new Date(Date.now()+hours*3600000);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
  async function capture(label,scope=page){
    const fields=await scope.locator('input,select,textarea').evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label')||n.closest('label')?.innerText?.trim().slice(0,100)||n.name||n.type,name:n.name,type:n.type,required:n.required,disabled:n.disabled,value:n.type==='password'?'[redacted]':n.value})));
    inventory.push({label,fields});
    await page.screenshot({path:`${root}/${String(++sequence).padStart(3,'0')}-${label.replace(/[^a-z0-9]+/gi,'-')}.png`,fullPage:true});
  }
  async function sql(label,table,id,expected,storage='payload'){
    const file=`${root}/checkpoints/${run}-${String(checks.length).padStart(4,'0')}.json`;
    writeFileSync(file,JSON.stringify({label,table,id,expected,storage}));
    const deadline=Date.now()+30000;while(!existsSync(file+'.result')&&Date.now()<deadline)await delay(100);
    assert.ok(existsSync(file+'.result'),'SQL verifier did not reply: '+label);
    assert.equal(readFileSync(file+'.result','utf8'),'PASS',label);
    checks.push({label,table,id,fields:Object.keys(expected),status:'PASS',verification:'Direct MySQL SELECT after UI save'});
    console.log('FIELD PASS: '+label+' ('+Object.keys(expected).length+' SQL fields)');
    writeFileSync(root+'/results.json',JSON.stringify({checks,inventory,bugs},null,2));
  }
  async function rejectUi(label,scope,action,message){
    const count=failures.length;await action();await scope.getByText(message,{exact:false}).first().waitFor();
    checks.push({label,status:'PASS',verification:'UI rejected invalid input'});await capture(label,scope);
    // A backend validation response is expected in this scenario.
    failures.splice(count);
  }
  const form=()=>page.getByRole('dialog');
  async function editLead(id){await go('/leads/'+id);await page.getByRole('button',{name:'Edit Lead',exact:true}).click();await form().getByLabel('Customer name',{exact:true}).waitFor();}
  async function saveLead(id){await change('PUT','/leads/'+id,()=>form().getByRole('button',{name:'Save changes',exact:true}).click());await form().waitFor({state:'hidden'});}
  async function fill(scope,values){for(const [name,value]of Object.entries(values))await scope.locator(`[name="${name}"]`).fill(String(value));}
  return {
    async loginValidation(){
      await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText('Username or email is required',{exact:true}).waitFor();checks.push({label:'Login blank fields rejected',status:'PASS'});
      await page.locator('[name="username"]').fill('owner@example.com');await page.locator('[name="password"]').fill('WrongPassword@1234');await rejectUi('Login wrong password rejected',page,()=>page.getByRole('button',{name:'Sign in',exact:true}).click(),'Invalid credentials');
    },
    async callValidation(scope){
      await scope.getByRole('button',{name:'Save call',exact:true}).click();await scope.getByText('Choose what happened on the call',{exact:false}).waitFor();checks.push({label:'Call outcome required',status:'PASS'});
      await scope.locator('[name="notes"]').fill('Audit call notes');await scope.locator('[name="nextFollowUpAt"]').fill(localFuture(40));await capture('Call all fields',scope);
    },
    async callSaved(lead){
      const call=(await api('/leads/'+lead.id+'/calls'))[0];await sql('Call outcome duration notes','crm_calls',call.id,{notes:'Audit call notes',durationSeconds:180,callStatus:'CONNECTED'});
      await go('/follow-ups?tab=pending');page.once('dialog',d=>d.accept());const follow=(await api('/leads/'+lead.id+'/follow-ups')).find(r=>r.note==='Audit call notes');assert.ok(follow,'Call again on must create a follow-up');
      await sql('Call again on creates follow-up','crm_follow_ups',follow.id,{note:'Audit call notes',status:'PENDING'});
      await change('POST','/leads/follow-ups/'+follow.id+'/cancel',()=>page.locator('tr').filter({hasText:'Audit call notes'}).getByRole('button',{name:'Cancel',exact:true}).click());await go('/leads/'+lead.id);
    },
    async signupValidation(signupPage){
      const fields=signupPage.locator('form');assert.equal(await fields.evaluate(n=>n.checkValidity()),false);checks.push({label:'Signup blank required fields rejected',status:'PASS'});
      await signupPage.getByLabel('Full name',{exact:false}).fill('Validation User');await signupPage.getByLabel('Username',{exact:false}).fill('validation.user');await signupPage.getByLabel('Email',{exact:false}).fill('validation@example.com');
      await signupPage.locator('input[autocomplete="new-password"]').first().fill('weakpassword');await signupPage.getByLabel('Confirm password',{exact:false}).fill('weakpassword');await signupPage.getByRole('button',{name:'Submit registration',exact:true}).click();
      // Browser minlength and application password-strength validation both block this value.
      await signupPage.getByRole('alert').filter({hasText:/upper and lowercase/}).waitFor();checks.push({label:'Signup weak password rejected',status:'PASS'});
      await signupPage.locator('input[autocomplete="new-password"]').first().fill('SignupTest@1234');await signupPage.getByLabel('Confirm password',{exact:false}).fill('MismatchTest@1234');await signupPage.getByRole('button',{name:'Submit registration',exact:true}).click();await signupPage.getByText('Passwords do not match.',{exact:true}).waitFor();checks.push({label:'Signup password confirmation mismatch rejected',status:'PASS'});
    },
    async uploadValidation(application,type){
      assert.equal(await page.getByRole('button',{name:'Upload document',exact:true}).isDisabled(),true);checks.push({label:'Document type and file required',status:'PASS'});
      await page.getByLabel('Document type',{exact:true}).selectOption(String(type.id));await page.locator('input[type=file]').setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('invalid file')});
      await rejectUi('Unsupported document file rejected',page,()=>page.getByRole('button',{name:'Upload document',exact:true}).click(),'Only PDF, PNG and JPEG');
      await page.locator('input[type=file]').setInputFiles({name:'spoof.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a pdf')});
      await rejectUi('Document signature mismatch rejected',page,()=>page.getByRole('button',{name:'Upload document',exact:true}).click(),'File content does not match');
    },
    async documentRejection(application,type,pdf){
      await go('/documents');page.once('dialog',d=>d.accept('Unreadable identity scan'));
      const rows=await change('PATCH','/documents/'+(await api('/documents')).content[0].id+'/reject',()=>page.getByRole('button',{name:'Reject',exact:true}).click());
      await sql('Document rejection reason','crm_documents',rows.id,{verificationStatus:'REJECTED',rejectionReason:'Unreadable identity scan'});
      await go('/applications/'+application.id);await page.getByLabel('Document type',{exact:true}).selectOption(String(type.id));await page.locator('input[type=file]').setInputFiles({name:'qa-identity.pdf',mimeType:'application/pdf',buffer:pdf});
      await change('POST','/applications/'+application.id+'/documents',()=>page.getByRole('button',{name:'Upload document',exact:true}).click());await capture('Replacement document upload');
    },
    async masters(records){
      for(const [key,type]of Object.entries({source:'lead-sources',product:'loan-products',department:'departments',lender:'lenders',campaign:'campaigns',documentType:'document-types'})){
        const row=records[key];await sql(type+' create','master_records',row.id,{code:row.code,name:row.name,active:true},'row');
        await go('/settings');const label=type.replaceAll('-',' ').replace(/^\w/,x=>x.toUpperCase());await page.locator('.side-menu').getByRole('button',{name:label,exact:true}).click();
        await page.locator('tr').filter({hasText:row.code}).getByRole('button',{name:'Edit',exact:true}).click();
        await form().getByLabel('Name',{exact:true}).fill(row.name+' Edited');await capture(type+' edit',form());
        await change('PUT','/master/'+type+'/'+row.id,()=>form().getByRole('button',{name:'Save',exact:true}).click());await form().waitFor({state:'hidden'});
        await sql(type+' edit','master_records',row.id,{code:row.code,name:row.name+' Edited',active:true},'row');
        await page.locator('tr').filter({hasText:row.code}).getByRole('button',{name:'Edit',exact:true}).click();await form().getByLabel('Name',{exact:true}).fill(row.name);
        await change('PUT','/master/'+type+'/'+row.id,()=>form().getByRole('button',{name:'Save',exact:true}).click());await form().waitFor({state:'hidden'});
      }
      await go('/settings');await page.locator('.side-menu').getByRole('button',{name:'System',exact:true}).click();
      await page.getByLabel('Company name',{exact:true}).fill('Field Audit CRM');await page.getByLabel('Timezone',{exact:true}).fill('Invalid/Timezone');await page.getByLabel('Lead response SLA (hours)',{exact:true}).fill('48');
      await rejectUi('System invalid timezone',page,()=>page.getByRole('button',{name:'Save settings',exact:true}).click(),'Invalid timezone');
      await page.getByLabel('Timezone',{exact:true}).fill('Asia/Kolkata');await capture('System settings');
      await change('PUT','/settings/system',()=>page.getByRole('button',{name:'Save settings',exact:true}).click());
      await sql('System settings all fields','settings','system',{companyName:'Field Audit CRM',timezone:'Asia/Kolkata',slaHours:48});
      await go('/settings');await page.locator('.side-menu').getByRole('button',{name:'System',exact:true}).click();await page.waitForFunction(()=>[...document.querySelectorAll('input')].some(n=>n.value==='Field Audit CRM'));assert.equal(await page.getByLabel('Company name',{exact:true}).inputValue(),'Field Audit CRM');
      await page.locator('.side-menu').getByRole('button',{name:'Reminders',exact:true}).click();await page.getByLabel('Follow-up reminder (minutes before due)',{exact:true}).fill('30');await capture('Reminder settings');
      await change('PUT','/settings/reminders',()=>page.getByRole('button',{name:'Save settings',exact:true}).click());await sql('Reminder settings','settings','reminders',{followUpReminderMinutes:30});
    },
    async employeeValidation(scope){
      await page.getByRole('button',{name:'Create employee',exact:true}).click();await scope.getByText('Full name is required',{exact:false}).waitFor();checks.push({label:'Employee required fields',status:'PASS'});
      await fill(scope,{fullName:'Invalid Employee',username:'x',email:'bad',temporaryPassword:'weak'});await page.getByRole('button',{name:'Create employee',exact:true}).click();
      assert.ok(await scope.locator('.invalid').count()>=3);await capture('Employee invalid identity and password',scope);
      await fill(scope,{phone:'9876543201',designation:'Sales Consultant',joiningDate:'2026-01-15'});
    },
    async employee(employee,department){
      await sql('Employee create all fields','employees',employee.id,{full_name:'QA Employee',username:'qa.employee',email:'qa.employee@example.com',phone:'9876543201',designation:'Sales Consultant',joining_date:'2026-01-15',department_id:department.id,role:'EMPLOYEE',account_status:'ACTIVE'},'row');
      await go('/team/employees/'+employee.id);await page.getByRole('button',{name:'Edit employee',exact:true}).click();
      for(const [label,value]of Object.entries({'Full name':'QA Employee Updated',Email:'qa.updated@example.com',Phone:'9876543202',Designation:'Senior Consultant'}))await form().getByLabel(label,{exact:false}).fill(value);
      await form().getByLabel('Manager',{exact:false}).selectOption('1');await capture('Employee edit all fields',form());
      await change('PUT','/employees/'+employee.id,()=>form().getByRole('button',{name:'Save employee',exact:true}).click());await form().waitFor({state:'hidden'});
      await sql('Employee edit all fields','employees',employee.id,{full_name:'QA Employee Updated',email:'qa.updated@example.com',phone:'9876543202',designation:'Senior Consultant',manager_id:1,department_id:department.id,role:'EMPLOYEE'},'row');
      // Keep the existing workflow's employee name stable for target selectors.
      await page.getByRole('button',{name:'Edit employee',exact:true}).click();await form().getByLabel('Full name',{exact:false}).fill('QA Employee');
      await change('PUT','/employees/'+employee.id,()=>form().getByRole('button',{name:'Save employee',exact:true}).click());await form().waitFor({state:'hidden'});
    },
    async leadValidation(scope){
      await scope.getByRole('button',{name:'Create lead',exact:true}).click();await scope.getByText('Full name is required',{exact:false}).waitFor();checks.push({label:'Lead required fields',status:'PASS'});
      await fill(scope,{fullName:'Field Audit',phone:'123',alternatePhone:'123',email:'not-an-email',requestedAmount:'-1',tenureMonths:'0',monthlyIncome:'-1'});
      await scope.getByRole('button',{name:'Create lead',exact:true}).click();assert.ok(await scope.locator('.invalid').count()>=2);await capture('Lead invalid contact and amounts',scope);
      await fill(scope,{alternatePhone:'9876543203',email:'customer.audit@example.com',city:'Chennai',nextActionAt:localFuture(72)});
    },
    async lead(lead,{source,product,department,campaign,employee}){
      await sql('Lead create all visible fields','crm_leads',lead.id,{customerName:'QA Customer',phone:'9876543210',alternatePhone:'9876543203',email:'customer.audit@example.com',city:'Chennai',requestedAmount:100000,tenureMonths:12,monthlyIncome:50000,employmentType:'SALARIED',priority:'MEDIUM',sourceId:source.id,productId:product.id,campaignId:campaign.id,departmentId:department.id,employeeId:employee.id,notes:'QA persisted lead'});
      for(const [owner,name]of [[1,'Super Administrator'],[employee.id,'QA Employee']]){
        await go('/leads/'+lead.id);await page.getByRole('button',{name:'Reassign',exact:true}).click();await form().locator('.employee-dropdown-trigger').click();await page.getByRole('option').filter({hasText:name}).click();await form().locator('[name="reason"]').fill('Audit reassignment '+owner);await capture('Lead reassignment '+owner,form());
        await change('PUT','/leads/'+lead.id+'/assign',()=>form().getByRole('button',{name:'Reassign lead',exact:true}).click());await form().waitFor({state:'hidden'});await sql('Lead reassignment '+owner,'crm_leads',lead.id,{employeeId:owner});
      }
      await editLead(lead.id);
      const values={'Customer name':'QA Customer','Phone':'9876543210','Alternate phone':'9876543204','Email':'customer.edited@example.com','Address':'42 Audit Street','Company':'Audit Industries','City / location':'Bengaluru','Date of birth':'1992-06-15','Requested amount':'120000','Tenure (months)':'24','Employment type':'BUSINESS','Monthly income':'65000','Next follow-up':localFuture(80),'Notes':'Edited field audit notes'};
      for(const [label,value]of Object.entries(values))await form().getByLabel(label,{exact:label!=='Notes'}).fill(value);
      await form().getByLabel('Priority',{exact:false}).selectOption('HIGH');await capture('Lead edit all standard fields',form());await saveLead(lead.id);
      await sql('Lead edit all standard fields','crm_leads',lead.id,{customerName:'QA Customer',phone:'9876543210',alternatePhone:'9876543204',email:'customer.edited@example.com',address:'42 Audit Street',company:'Audit Industries',city:'Bengaluru',dobIfRequired:'1992-06-15',requestedAmount:120000,tenureMonths:24,employmentType:'BUSINESS',monthlyIncome:65000,notes:'Edited field audit notes',priority:'HIGH',sourceId:source.id,productId:product.id,campaignId:campaign.id,departmentId:department.id});
      await editLead(lead.id);assert.equal(await form().getByLabel('Address',{exact:true}).inputValue(),'42 Audit Street');assert.equal(await form().getByLabel('Next follow-up',{exact:true}).inputValue(),values['Next follow-up']);
      for(const [type,label]of [['TEXT','Audit Reference'],['NUMBER','Audit Score'],['DATE','Audit Date'],['BOOLEAN','Audit Consent']]){
        await form().getByRole('button',{name:'Add field',exact:true}).click();await form().getByLabel('Custom field label',{exact:true}).fill(label);await form().getByLabel('Custom field type',{exact:true}).selectOption(type);
        const definition=await change('POST','/leads/custom-fields',()=>form().getByRole('button',{name:'Save field',exact:true}).click());await sql('Custom field definition '+type,'crm_custom_fields',definition.id,{fieldType:type,label});
      }
      await form().getByLabel('Audit Reference',{exact:false}).fill('REF-AUDIT-123');await form().getByLabel('Audit Score',{exact:false}).fill('0');await form().getByLabel('Audit Date',{exact:false}).fill('2026-01-15');await form().getByLabel('Audit Consent',{exact:false}).selectOption('false');
      await capture('Lead custom fields four types',form());await saveLead(lead.id);
      await sql('Custom field values including zero and false','crm_leads',lead.id,{'customFields.audit_reference':'REF-AUDIT-123','customFields.audit_score':0,'customFields.audit_date':'2026-01-15','customFields.audit_consent':false});
      await editLead(lead.id);await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog] label')].some(label=>label.textContent.includes('Audit Score')&&label.querySelector('input')?.value==='0'));assert.equal(await form().getByLabel('Audit Score',{exact:false}).inputValue(),'0');assert.equal(await form().getByLabel('Audit Consent',{exact:false}).inputValue(),'false');await form().getByRole('button',{name:'Cancel',exact:true}).click();
      // Exercise the separate status action, including required reason and review date.
      for(const [status,reason]of [['ON_HOLD',''],['CONTACTED',''],['NOT_INTERESTED','Customer declined after review']]){
        if(status==='NOT_INTERESTED')continue; // terminal branch is exercised by a separate imported lead.
        await go('/leads/'+lead.id);await page.getByRole('button',{name:'Change status',exact:true}).click();await form().locator('[name="status"]').selectOption(status);
        if(status==='ON_HOLD')await form().locator('[name="reviewAt"]').fill(localFuture(96));
        await form().locator('[name="note"]').fill('Audit status note '+status);
        await capture('Lead status '+status,form());await change('PUT','/leads/'+lead.id+'/status',()=>form().getByRole('button',{name:'Update status',exact:true}).click());await form().waitFor({state:'hidden'});await sql('Lead status '+status,'crm_leads',lead.id,{status,statusNote:'Audit status note '+status});
      }
      await go('/leads/'+lead.id);
    },
    async followups(lead,me){
      await go('/leads/'+lead.id);await page.getByRole('button',{name:'Add follow-up',exact:true}).click();
      await form().locator('[name="dueAt"]').fill('2020-01-01T10:00');await form().getByRole('button',{name:'Add follow-up',exact:true}).click();await form().getByText('Pick a time in the future',{exact:false}).waitFor();checks.push({label:'Follow-up past date rejected',status:'PASS'});
      const due=localFuture(50);await form().locator('[name="dueAt"]').fill(due);await form().locator('[name="note"]').fill('Audit scheduled notes');
      await form().locator('.employee-dropdown-trigger').click();await page.getByRole('option').filter({hasText:'Super Administrator'}).click();
      const row=await change('POST','/leads/'+lead.id+'/follow-ups',()=>form().getByRole('button',{name:'Add follow-up',exact:true}).click());await form().waitFor({state:'hidden'});
      await sql('Follow-up schedule all fields','crm_follow_ups',row.id,{note:'Audit scheduled notes',employeeId:me.id,status:'PENDING',followUpType:'CALL_BACK',priority:'MEDIUM'});
      await go('/follow-ups?tab=pending');const tr=page.locator('tr').filter({hasText:'Audit scheduled notes'});await tr.getByRole('button',{name:'Reschedule / edit',exact:true}).click();const next=localFuture(60);await form().getByLabel('Follow-up date and time',{exact:false}).fill(next);await form().getByLabel('Notes',{exact:false}).fill('Audit rescheduled notes');await capture('Follow-up reschedule all fields',form());
      await change('PATCH','/leads/follow-ups/'+row.id,()=>form().getByRole('button',{name:'Save changes',exact:true}).click());await form().waitFor({state:'hidden'});await sql('Follow-up reschedule','crm_follow_ups',row.id,{note:'Audit rescheduled notes',status:'PENDING'});
      const refreshed=(await api('/leads/'+lead.id+'/follow-ups')).find(r=>r.id===row.id);assert.equal(new Date(refreshed.dueAt).getTime(),new Date(next).getTime());
      page.once('dialog',dialog=>dialog.accept());await change('POST','/leads/follow-ups/'+row.id+'/cancel',()=>page.locator('tr').filter({hasText:'Audit rescheduled notes'}).getByRole('button',{name:'Cancel',exact:true}).click());await sql('Follow-up cancellation','crm_follow_ups',row.id,{status:'CANCELLED'});
    },
    async application(application,lead){
      await sql('Disbursed application','crm_applications',application.id,{status:'DISBURSED',approvedAmount:90000,leadId:lead.id});
      const deal=(await api('/deals')).content[0];await sql('Automatic deal','crm_deals',deal.id,{status:'FINALIZED',disbursedAmount:90000,applicationId:application.id});
      const doc=(await api('/documents')).content[0];await sql('Document upload metadata and verification','crm_documents',doc.id,{verificationStatus:'VERIFIED',fileName:'qa-identity.pdf',applicationId:application.id});
      const call=(await api('/leads/'+lead.id+'/calls'))[0];await sql('Logged call','crm_calls',call.id,{durationSeconds:180,leadId:lead.id,callStatus:'CONNECTED'});
      await sql('Qualified customer contact','crm_customers',lead.customerId,{name:'QA Customer',phone:'9876543210',email:'customer.edited@example.com',alternatePhone:'9876543204',city:'Bengaluru',address:'42 Audit Street',dobIfRequired:'1992-06-15'});
    },
    async finish(records){
      for(const type of ['summary','leads','applications','employees','attendance','follow-ups']){
        await go('/reports');await page.locator('.report-filters select').selectOption(type);await page.getByRole('button',{name:'Export CSV',exact:true}).waitFor();
        const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/reports/'+type&&r.ok());await page.getByRole('button',{name:'Run report',exact:true}).click();await response;
        const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export CSV',exact:true}).click();const csv=readFileSync(await(await download).path(),'utf8');assert.ok(csv.length>10);checks.push({label:'Report '+type+' filter/run/export',status:'PASS'});await capture('Report '+type);
      }
      const attendance=(await api('/attendance/my'))[0];await sql('Attendance login persisted','crm_attendance',attendance.id,{employeeId:records.me.id});
      await go('/leads');await page.getByRole('button',{name:'Import Leads',exact:true}).click();
      await form().locator('input[type=file]').setInputFiles({name:'audit-import.csv',mimeType:'text/csv',buffer:Buffer.from('Name,Phone,Email,Company,City,Date of birth,Source,Campaign,Product,Department ID,Status,Priority,Requested amount,Tenure,Employment type,Monthly income,Notes\nAudit Import,9876543299,import.audit@example.com,Import Corp,Mumbai,1990-03-20,QA_SOURCE,QA_CAMPAIGN,QA_PRODUCT,'+records.department.id+',CONTACTED,HIGH,45000,18,SALARIED,35000,Imported audit notes\n')});
      await form().getByRole('button',{name:'Import valid rows',exact:true}).waitFor();await capture('CSV import mapping and preview',form());page.once('dialog',d=>d.accept());const imported=await change('POST','/leads/import',()=>form().getByRole('button',{name:'Import valid rows',exact:true}).click());assert.equal(imported.importedCount,1,JSON.stringify(imported));const id=imported.rows.find(r=>r.imported).leadId;
      await sql('Imported mapped fields','crm_leads',id,{status:'CONTACTED',employeeId:records.employee.id,sourceId:records.source.id,productId:records.product.id,campaignId:records.campaign.id,departmentId:records.department.id,customerName:'Audit Import',phone:'9876543299',email:'import.audit@example.com',company:'Import Corp',city:'Mumbai',dobIfRequired:'1990-03-20',priority:'HIGH',requestedAmount:45000,tenureMonths:18,monthlyIncome:35000,employmentType:'SALARIED',notes:'Imported audit notes'});
      await page.keyboard.press('Escape');
      for(const status of ['REJECTED','CANCELLED']){
        await go('/leads/'+id);await page.getByRole('button',{name:'Start application',exact:true}).click();await form().locator('[name="lenderId"]').selectOption(String(records.lender.id));await form().locator('[name="requestedAmount"]').fill('45000');
        const application=await change('POST','/applications',()=>form().getByRole('button',{name:'Start application',exact:true}).click());await go('/applications/'+application.id);
        await page.getByLabel('Move application to',{exact:true}).selectOption(status);assert.equal(await page.getByLabel('Reason',{exact:true}).evaluate(n=>n.checkValidity()),false);
        await page.getByLabel('Reason',{exact:true}).fill('Audit application '+status);await capture('Application '+status+' reason');await change('PATCH','/applications/'+application.id+'/status',()=>page.getByRole('button',{name:'Update status',exact:true}).click());
        await sql('Application '+status+' reason','crm_applications',application.id,{status,[status==='REJECTED'?'rejectionReason':'cancellationReason']:'Audit application '+status,requestedAmount:45000,lenderId:records.lender.id});
      }
      await go('/leads/'+id);await page.getByRole('button',{name:'Change status',exact:true}).click();await form().locator('[name="status"]').selectOption('NOT_INTERESTED');
      await form().getByRole('button',{name:'Update status',exact:true}).click();await form().getByText(/reason/i).first().waitFor();
      await form().locator('[name="reason"]').fill('Customer declined after review');await change('PUT','/leads/'+id+'/status',()=>form().getByRole('button',{name:'Update status',exact:true}).click());await form().waitFor({state:'hidden'});await sql('Lead terminal status reason','crm_leads',id,{status:'NOT_INTERESTED',statusReason:'Customer declined after review'});
      await go('/leads');let tr=page.locator('tr').filter({hasText:'Audit Import'});await tr.getByRole('button',{name:'Archive',exact:true}).click();await change('POST','/leads/bulk-delete',()=>form().getByRole('button',{name:'Archive 1',exact:true}).click());await form().waitFor({state:'hidden'});
      await page.getByRole('button',{name:'Show archived leads',exact:true}).click();tr=page.locator('tr').filter({hasText:'Audit Import'});await change('PUT','/leads/'+id+'/restore',()=>tr.getByRole('button',{name:'Restore',exact:true}).click());await sql('Lead restore','crm_leads',id,{archivedAt:null});
      await capture('Archived lead restored');
      await sql('Monthly target fields','crm_targets',1,{employeeId:records.employee.id,callsTarget:10,conversionsTarget:2});
      await go('/notifications');const notifications=await api('/notifications');
      if(notifications.length){const notice=notifications[0];await sql('Notification read state','crm_notifications',notice.id,{read:true});await change('PATCH','/notifications/'+notice.id+'/dismiss',()=>page.locator('.notif').first().getByRole('button',{name:'Dismiss',exact:true}).click());await sql('Notification dismissal','crm_notifications',notice.id,{dismissed:true});}
      for(const path of ['/calls','/customers','/customers/'+records.lead.customerId,'/deals','/team/workload','/attendance/my','/team/attendance','/audit','/profile','/duplicates']){await go(path);await page.waitForLoadState('networkidle');await capture('Module '+path);}
      await go('/customers');await page.getByRole('button',{name:'Archive existing customers',exact:true}).click();await capture('Customer archive confirmation',form());
      await change('POST','/customers/archive-existing',()=>form().getByRole('button',{name:'Archive existing customers',exact:true}).click());await form().waitFor({state:'hidden'});
      const archived=await api('/customers/'+records.lead.customerId);assert.ok(archived.archivedAt);await sql('Customer archive persisted','crm_customers',records.lead.customerId,{archivedAt:archived.archivedAt});
      writeFileSync(root+'/results.json',JSON.stringify({checks,inventory,bugs,summary:{sqlFields:checks.reduce((n,c)=>n+(c.fields?.length||0),0),checks:checks.length}},null,2));
    },
  };
}
