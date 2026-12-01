import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { readLeadImportFile, normalizeImportBirthDate } from '../src/utils/leadImport.js';

test('CSV preserves ISO birth dates, timestamps and literal phone numbers', () => {
  const data=readLeadImportFile(Buffer.from('Name,Phone,DOB,Next follow-up\nAudit,0987654321,1990-03-20,2027-01-10T14:30\n'));
  assert.deepEqual(data.rows[0].values,['Audit','0987654321','1990-03-20','2027-01-10T14:30']);
});

test('Excel date cells retain their calendar date and DOB drops the time portion', () => {
  const sheet=XLSX.utils.aoa_to_sheet([['Name','DOB'],['Audit',32952]]);
  sheet.B2.z='yyyy-mm-dd';const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,sheet,'Leads');
  const data=readLeadImportFile(XLSX.write(workbook,{type:'buffer',bookType:'xlsx'}));
  assert.equal(normalizeImportBirthDate(data.rows[0].values[1]),'1990-03-20');
});
