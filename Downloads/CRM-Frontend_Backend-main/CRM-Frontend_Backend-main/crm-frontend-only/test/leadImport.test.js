import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { detectLeadImportMapping, readLeadImportWorkbook } from '../src/utils/leadImport.js';

const makeRows = (count) => [
  ['Customer Full Name', 'Phone Number', 'Company', 'Location', 'Lead Source', 'Status'],
  ...Array.from({ length: count }, (_, index) => [`Lead ${index + 1}`, `98765${String(index).padStart(5, '0')}`, `Co ${index}`, 'Pune', 'Referral', 'NEW']),
];

const csvWorkbook = (count) => XLSX.read(makeRows(count).map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n'), { type: 'string' });
const excelWorkbook = (count) => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(makeRows(count)), 'Leads');
  return XLSX.read(XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' }), { type: 'buffer' });
};

for (const format of ['CSV', 'Excel']) {
  const load = format === 'CSV' ? csvWorkbook : excelWorkbook;
  for (const rowCount of [1, 500, 2500]) {
    test(`${format}: parses ${rowCount} data rows, excluding the header`, () => {
      const parsed = readLeadImportWorkbook(load(rowCount));
      assert.equal(parsed.rows.length, rowCount);
      assert.equal(parsed.rows[0].rowNumber, 2);
      assert.equal(parsed.rows.at(-1).rowNumber, rowCount + 1);
    });
  }
  test(`${format}: rejects 2501 data rows`, () => {
    assert.throws(() => readLeadImportWorkbook(load(2501)), /2500 data rows/);
  });
}

test('detects the flexible lead field headings', () => {
  const parsed = readLeadImportWorkbook(csvWorkbook(1));
  const mapping = detectLeadImportMapping(parsed.columns);
  assert.equal(parsed.columns[Number(mapping.name)].label, 'Customer Full Name');
  assert.equal(parsed.columns[Number(mapping.phone)].label, 'Phone Number');
  assert.equal(parsed.columns[Number(mapping.company)].label, 'Company');
  assert.equal(parsed.columns[Number(mapping.city)].label, 'Location');
  assert.equal(parsed.columns[Number(mapping.sourceId)].label, 'Lead Source');
  assert.equal(parsed.columns[Number(mapping.status)].label, 'Status');
});


test('detects phone numbers under an unfamiliar campaign heading', () => {
  const mapping = detectLeadImportMapping([{ key: '0', label: 'OCT 12 ASISH' }], [
    { values: ['9665650051'] }, { values: ['9172220202'] },
  ]);
  assert.equal(mapping.phone, '0');
  assert.equal(mapping.name, '');
});

test('corrects an automatically detected name heading containing phone numbers', () => {
  const mapping = detectLeadImportMapping([{ key: '0', label: 'Name' }], [{ values: ['9665650051'] }]);
  assert.equal(mapping.phone, '0');
  assert.equal(mapping.name, '');
});

test('does not guess between multiple phone columns or arbitrary text', () => {
  const columns = [{ key: '0', label: 'A' }, { key: '1', label: 'B' }];
  assert.equal(detectLeadImportMapping(columns, [{ values: ['9665650051', '9172220202'] }]).phone, '');
  assert.equal(detectLeadImportMapping(columns, [{ values: ['Some name', 'Pune'] }]).phone, '');
});


test('headerless sheet preserves first customer and maps name and phone', () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['SUJATA MORE','9665650051'],['PAYAL PANDHARKAR','9172220202']]), 'Leads');
  const parsed = readLeadImportWorkbook(workbook);
  assert.equal(parsed.hasHeader,false); assert.equal(parsed.rows.length,2);
  assert.equal(parsed.rows[0].rowNumber,1); assert.equal(parsed.rows[0].values[0],'SUJATA MORE');
  assert.equal(parsed.columns[0].label,'Column A'); assert.equal(parsed.columns[0].sample,'SUJATA MORE');
  const mapping=detectLeadImportMapping(parsed.columns,parsed.rows);
  assert.equal(mapping.name,'0'); assert.equal(mapping.phone,'1');
  assert.throws(()=>readLeadImportWorkbook(workbook,1),/limited to 1 data rows/);
});

test('header setting can be overridden for name-only lists', () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['SUJATA MORE'],['PAYAL PANDHARKAR']]),'Leads');
  assert.equal(readLeadImportWorkbook(workbook,2500,{hasHeader:false}).rows.length,2);
  assert.equal(readLeadImportWorkbook(workbook,2500,{hasHeader:true}).rows.length,1);
});

test('maps common punctuated headings', () => {
  const mapping=detectLeadImportMapping([{key:'0',label:'Mobile No.'},{key:'1',label:'Customer Name'},{key:'2',label:'Company'}]);
  assert.equal(mapping.phone,'0'); assert.equal(mapping.name,'1'); assert.equal(mapping.company,'2');
});
