import * as XLSX from 'xlsx/xlsx.mjs';

export const MAX_LEAD_IMPORT_ROWS = 2500;

// CSV values must remain literal; Excel date cells need their number format.
export const readLeadImportFile = (buffer, options = {}) => readLeadImportWorkbook(XLSX.read(buffer, {
  type: 'array', raw: true, cellDates: false, cellNF: true,
}), MAX_LEAD_IMPORT_ROWS, options);
export const normalizeImportBirthDate = (value) => {
  const text = String(value ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(text) ? text.slice(0, 10) : text;
};

export const LEAD_IMPORT_FIELDS = [
  { key: 'name', label: 'Customer name', aliases: ['name', 'fullname', 'customername', 'customerfullname', 'borrowername', 'applicantname'] },
  { key: 'phone', label: 'Mobile / phone', aliases: ['mobile', 'mobilenumber', 'mobilephone', 'phone', 'phonenumber', 'telephone', 'contactnumber', 'primarycontact', 'number', 'contact', 'contactno', 'mobileno', 'phoneno', 'whatsapp', 'whatsappnumber'] },
  { key: 'alternatePhone', label: 'Alternate phone', aliases: ['alternatephone', 'alternatephonenumber', 'secondaryphone'] },
  { key: 'email', label: 'Email', aliases: ['email', 'emailaddress', 'customeremail', 'borroweremail'] },
  { key: 'company', label: 'Company', aliases: ['company', 'companyname', 'employer', 'employername', 'businessname'] },
  { key: 'city', label: 'Location / city', aliases: ['city', 'location', 'address', 'area', 'town'] },
  { key: 'dobIfRequired', label: 'Date of birth (YYYY-MM-DD)', aliases: ['dateofbirth', 'dob', 'dobifrequired', 'birthdate'] },
  { key: 'sourceId', label: 'Lead source (ID, code, or name)', aliases: ['source', 'leadsource', 'sourceid', 'sourcename'] },
  { key: 'campaignId', label: 'Campaign (ID, code, or name)', aliases: ['campaign', 'campaignid', 'campaignname'] },
  { key: 'productId', label: 'Loan product (ID, code, or name)', aliases: ['product', 'loanproduct', 'loanproductid', 'productname'] },
  { key: 'departmentId', label: 'Department ID', aliases: ['departmentid', 'deptid'] },
  { key: 'status', label: 'Lead status', aliases: ['status', 'leadstatus'] },
  { key: 'priority', label: 'Priority', aliases: ['priority', 'leadpriority'] },
  { key: 'requestedAmount', label: 'Requested amount', aliases: ['requestedamount', 'loanamount', 'amount'] },
  { key: 'tenureMonths', label: 'Tenure (months)', aliases: ['tenure', 'tenuremonths', 'loanterm'] },
  { key: 'employmentType', label: 'Employment type', aliases: ['employmenttype', 'employment', 'occupation'] },
  { key: 'monthlyIncome', label: 'Monthly income', aliases: ['monthlyincome', 'income', 'salary'] },
  { key: 'nextActionAt', label: 'Next follow-up date/time (ISO format)', aliases: ['nextactionat', 'followup', 'followupdate', 'followupdatetime', 'nextfollowup'] },
  { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments', 'remarks'] },
];

export const normalizeImportHeader = (value) => String(value ?? '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

const cellText = (cell) => {
  if (!cell || cell.v == null) return '';
  if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) {
    const date = XLSX.SSF.parse_date_code(cell.v);
    if (date) return `${String(date.y).padStart(4, '0')}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}T${String(date.H).padStart(2, '0')}:${String(date.M).padStart(2, '0')}:${String(Math.floor(date.S)).padStart(2, '0')}`;
  }
  return String(XLSX.utils.format_cell(cell) ?? '').trim();
};

/** Convert the first worksheet into a bounded row list without sheet_to_json's full-sheet duplicate. */
export function readLeadImportWorkbook(workbook, maxRows = MAX_LEAD_IMPORT_ROWS, options = {}) {
  const sheetName = workbook.SheetNames?.[0];
  const sheet = sheetName && workbook.Sheets?.[sheetName];
  if (!sheet?.['!ref']) throw new Error('The selected file has no data rows.');
  const bounds = XLSX.utils.decode_range(sheet['!ref']);
  const headerRow = bounds.s.r;
  const columns = [];
  for (let column = bounds.s.c; column <= bounds.e.c; column += 1) {
    columns.push({ key: String(column - bounds.s.c), label: cellText(sheet[XLSX.utils.encode_cell({ r: headerRow, c: column })]) });
  }
  const knownHeading = columns.some((column) => LEAD_IMPORT_FIELDS.some((field) => field.aliases.includes(normalizeImportHeader(column.label))));
  const firstRowHasContact = columns.some((column) => /^(?:\+91)?[6-9]\d{9}$/.test(column.label.replace(/[\s().-]/g, '')) || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(column.label));
  const hasHeader = options.hasHeader ?? (knownHeading || !firstRowHasContact);
  const firstValues = columns.map((column) => column.label);
  columns.forEach((column, index) => {
    column.sample = hasHeader ? '' : firstValues[index];
    if (!hasHeader) column.label = `Column ${XLSX.utils.encode_col(bounds.s.c + index)}`;
  });

  const byRow = new Map();
  for (const address in sheet) {
    if (address.startsWith('!')) continue;
    const cell = sheet[address];
    const value = cellText(cell);
    if (!value) continue;
    const coordinate = XLSX.utils.decode_cell(address);
    if (coordinate.r < headerRow + (hasHeader ? 1 : 0) || coordinate.c < bounds.s.c || coordinate.c > bounds.e.c) continue;
    if (!byRow.has(coordinate.r)) {
      if (byRow.size >= maxRows) throw new Error(`Import is limited to ${maxRows} data rows per file. This file has more.`);
      byRow.set(coordinate.r, { rowNumber: coordinate.r + 1, values: Array(columns.length).fill('') });
    }
    byRow.get(coordinate.r).values[coordinate.c - bounds.s.c] = value;
  }

  const rows = [...byRow.values()].sort((a, b) => a.rowNumber - b.rowNumber);
  if (!rows.length) throw new Error('The selected file has no data rows.');
  columns.forEach((column, index) => { column.sample = rows.find((row) => row.values[index])?.values[index] || ''; });
  return { columns, rows, hasHeader };
}

export function detectLeadImportMapping(columns, rows = []) {
  const mapped = {};
  const used = new Set();
  for (const field of LEAD_IMPORT_FIELDS) {
    const found = columns.find((column) => !used.has(column.key)
      && field.aliases.includes(normalizeImportHeader(column.label)));
    if (found) {
      mapped[field.key] = found.key;
      used.add(found.key);
    } else mapped[field.key] = '';
  }
  // Unknown headings (for example a campaign title) can still contain phone data.
  // Never replace a user's mapping or guess a name from arbitrary text.
  if (!mapped.phone && rows.length) {
    const candidates = columns.filter((column) => {
      const sample = rows.slice(0, 30).map((row) => String(row.values[Number(column.key)] ?? '').trim()).filter(Boolean);
      return sample.length > 0 && sample.every((value) => /^(?:\+91)?[6-9]\d{9}$/.test(value.replace(/[\s().-]/g, '')));
    });
    if (candidates.length === 1 && (!used.has(candidates[0].key) || mapped.name === candidates[0].key)) {
      if (mapped.name === candidates[0].key) mapped.name = '';
      mapped.phone = candidates[0].key;
    }
  }
  const infer = (field, matches) => {
    if (mapped[field]) return;
    const occupied = new Set(Object.values(mapped).filter(Boolean));
    const candidates = columns.filter((column) => !occupied.has(column.key) && matches(column));
    if (candidates.length === 1) mapped[field] = candidates[0].key;
  };
  const sampleFor = (column) => rows.slice(0, 30).map((row) => row.values[Number(column.key)]).filter(Boolean);
  infer('email', (column) => { const sample = sampleFor(column); return sample.length > 0 && sample.every((value) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)); });
  // Headerless two-column contact lists have one unambiguous name column.
  if (columns.every((column) => /^Column [A-Z]+$/.test(column.label)) && mapped.phone) {
    infer('name', (column) => { const sample = sampleFor(column); return sample.length > 0 && sample.every((value) => /^[\p{L}\p{M} .'-]+$/u.test(value)); });
  }
  return mapped;
}
