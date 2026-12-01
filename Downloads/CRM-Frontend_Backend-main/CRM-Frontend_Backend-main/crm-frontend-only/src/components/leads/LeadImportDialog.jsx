import {useI18n} from '../../i18n/I18nContext';
import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { leadApi } from '../../api/leadApi';
import { queryKeys } from '../../constants/queryKeys';
import { useToast } from '../../hooks/useToast';
import { detectLeadImportMapping, LEAD_IMPORT_FIELDS, MAX_LEAD_IMPORT_ROWS, readLeadImportFile, normalizeImportBirthDate } from '../../utils/leadImport';

const emptyMapping = () => Object.fromEntries(LEAD_IMPORT_FIELDS.map(({ key }) => [key, '']));
const cleanPhone = (value) => String(value ?? '').trim().replace(/[\s().-]/g, '').replace(/^\+91(?=\d{10}$)/, '');
const parseImportDateTime = (value) => {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (/^\d{4}-\d{2}-\d{2}(?:T| )\d{2}:\d{2}(?::\d{2})?$/.test(text)) return text.replace(' ', 'T').slice(0, 19);
  return text;
};

export function LeadImportDialog({ open, onClose }) {
  const {t}=useI18n();
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [mapping, setMapping] = useState(emptyMapping);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fileBuffer, setFileBuffer] = useState(null);
  const [hasHeader, setHasHeader] = useState(true);
  const queryClient = useQueryClient();
  const toast = useToast();

  const parsed = useMemo(() => rows.map((raw) => {
    const values = Object.fromEntries(LEAD_IMPORT_FIELDS.map(({ key }) => [key,
      mapping[key] === '' ? '' : String(raw.values[Number(mapping[key])] ?? '').trim()]));
    values.phone = cleanPhone(values.phone);
    values.alternatePhone = cleanPhone(values.alternatePhone);
    values.nextActionAt = parseImportDateTime(values.nextActionAt);
    values.dobIfRequired = normalizeImportBirthDate(values.dobIfRequired);
    const errors = [];
    if (values.name.length > 200 || (values.name && !/^[\p{L}\p{M} .'-]+$/u.test(values.name))) errors.push('Check Customer name mapping: names may contain letters, spaces, apostrophes, periods, or hyphens (max 200 characters)');
    if (values.phone && !/^[6-9]\d{9}$/.test(values.phone)) errors.push('Enter a valid 10-digit Indian mobile number');
    if (values.alternatePhone && !/^[6-9]\d{9}$/.test(values.alternatePhone)) errors.push('Enter a valid 10-digit Indian alternate phone number');
    if (values.email && (values.email.length > 255 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email))) errors.push('Email is invalid (max 255 characters)');
    if (values.requestedAmount && (!Number.isFinite(Number(values.requestedAmount)) || Number(values.requestedAmount) <= 0)) errors.push('Requested amount must be positive');
    if (values.tenureMonths && (!Number.isInteger(Number(values.tenureMonths)) || Number(values.tenureMonths) < 1 || Number(values.tenureMonths) > 600)) errors.push('Tenure must be 1-600 whole months');
    if (values.monthlyIncome && (!Number.isFinite(Number(values.monthlyIncome)) || Number(values.monthlyIncome) < 0)) errors.push('Monthly income must not be negative');
    if (values.city.length > 1000) errors.push('Location is too long (max 1000 characters)');
    if (values.company.length > 200) errors.push('Company must be at most 200 characters');
    if (!values.name && !values.phone && !values.email) errors.push('Provide at least one identifier: name, mobile number, or email');
    return { ...values, rowNumber: raw.rowNumber, errors };
  }), [rows, mapping]);

  const duplicateRows = useMemo(() => {
    const seen = new Set();
    const duplicates = new Set();
    parsed.forEach((row) => {
      const phoneKey = row.phone.replace(/\D/g, '');
      const emailKey = row.email.trim().toLowerCase();
      if (phoneKey && seen.has('phone:' + phoneKey)) duplicates.add(row.rowNumber);
      if (emailKey && seen.has('email:' + emailKey)) duplicates.add(row.rowNumber);
      if (phoneKey) seen.add('phone:' + phoneKey);
      if (emailKey) seen.add('email:' + emailKey);
    });
    return duplicates;
  }, [parsed]);

  const loadBuffer = (buffer, options = {}) => {
    try {
      const data = readLeadImportFile(buffer, options);
      setColumns(data.columns); setRows(data.rows); setHasHeader(data.hasHeader);
      setMapping(detectLeadImportMapping(data.columns, data.rows));
      setSummary(null); setError('');
    } catch (err) { setRows([]); setColumns([]); setError(err.message || 'Could not read this file.'); }
  };
  const preview = async (file) => {
    setError(''); setSummary(null); setRows([]); setColumns([]); setMapping(emptyMapping());
    setFileBuffer(null);
    if (!file) return;
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) { setError('Choose a CSV or Excel (.xlsx/.xls) file.'); return; }
    try {
      const buffer = await file.arrayBuffer();
      setFileBuffer(buffer); loadBuffer(buffer);
    } catch (err) { setError(err.message || 'Could not read this file.'); }
  };

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const response = await leadApi.importCommit(parsed.map(({ rowNumber, errors, ...fields }) => ({
        rowNumber,
        ...Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value === '' ? null : value])),
        errors: [...errors, ...(duplicateRows.has(rowNumber) ? ['Duplicate phone or email in this file'] : [])],
      })));
      setSummary(response);
      await queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      const importedCount = Number(response.importedCount) || 0;
      const rejectedCount = Number(response.rejectedCount) || 0;
      if (importedCount > 0 && rejectedCount > 0) {
        toast.info(`Import finished: ${importedCount} leads added, ${rejectedCount} rows failed. Review row results for details.`);
      } else if (importedCount > 0) {
        toast.success(`Leads imported successfully! ${importedCount} ${importedCount === 1 ? 'lead' : 'leads'} added.`);
      } else {
        toast.error(`No leads were imported. ${response.rows?.find((row) => !row.imported)?.message || `${rejectedCount} rows need attention.`}`);
      }
    } catch (err) { setError(err.message || 'Lead import failed.'); }
    finally { setBusy(false); }
  };

  const invalidCount = parsed.filter((row) => row.errors.length || duplicateRows.has(row.rowNumber)).length;
  const mappedColumns = new Set(Object.values(mapping).filter((key) => key !== ''));
  const unmappedColumns = columns.filter((column) => !mappedColumns.has(column.key));
  return (
    <Modal open={open} onClose={onClose} title="Import leads" size="lg">
      <div className="stack">
        <p className="muted">Upload a CSV or Excel file with up to {MAX_LEAD_IMPORT_ROWS.toLocaleString()} data rows. Common fields are detected automatically; map any supported lead field below. Each row needs at least one of name, mobile, or email.</p>
        <input type="file" accept=".csv,.xlsx,.xls,text/csv" onChange={(event) => preview(event.target.files?.[0])} />
        {fileBuffer && <label className="form-field"><span><input type="checkbox" checked={hasHeader} disabled={busy || Number(summary?.importedCount) > 0} onChange={(event) => loadBuffer(fileBuffer, { hasHeader: event.target.checked })} /> First row contains column headings</span><small className="muted">Uncheck when the first row contains a customer name and number. Every column can be mapped below; sample values help identify it.</small></label>}
        {summary && <div className={`alert ${summary.importedCount > 0 ? 'alert-success' : 'alert-danger'}`} role="status">{summary.importedCount} imported, {summary.rejectedCount} rejected. {summary.rows?.find((row) => !row.imported)?.message || ''}</div>}
        {columns.length > 0 && <>
          <div className="lead-import-mapping" aria-label="Map file columns to lead fields">
            {LEAD_IMPORT_FIELDS.map((field) => <label className="form-field" key={field.key}>
              <span className="form-label">{t(field.label)}</span>
              <select className="select" disabled={busy || Number(summary?.importedCount) > 0} value={mapping[field.key]} onChange={(event) => { setSummary(null); setMapping((current) => Object.fromEntries(Object.entries(current).map(([key, value]) => [key, key === field.key ? event.target.value : event.target.value !== '' && value === event.target.value ? '' : value]))); }}>
                <option value="">{t('Not mapped')}</option>
                {columns.map((column) => <option key={column.key} value={column.key}>{column.label || `(column ${Number(column.key) + 1})`}{column.sample ? ` - e.g. ${column.sample}` : ''}</option>)}
              </select>
            </label>)}
            {!mapping.name && !mapping.phone && !mapping.email && <div className="alert alert-warning" role="status">Map at least one column to Customer name, Mobile / phone, or Email. Each row still needs at least one value.</div>}
          </div>
          {unmappedColumns.length > 0 && <p className="muted">Not sent to the CRM because they are unmapped: {unmappedColumns.map((column) => column.label || `(column ${Number(column.key) + 1})`).join(', ')}.</p>}
        </>}
        <p className="muted">Successfully imported leads are shared equally among eligible active employees.</p>
        {error && <div className="alert alert-danger"><AlertCircle size={16} /> {error}</div>}
        {parsed.length > 0 && <>
          <p>{parsed.length.toLocaleString()} data rows · {invalidCount} invalid · review rows before import.</p>
          <div className="table-scroll"><table className="table"><thead><tr><th>{t('Row')}</th><th>{t('Name')}</th><th>{t('Mobile')}</th><th>{t('Email')}</th><th>{t('Source')}</th><th>{t('Status')}</th><th>{t('Validation')}</th></tr></thead><tbody>
            {parsed.slice(0, 30).map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.name || '—'}</td><td>{row.phone || '—'}</td><td>{row.email || '—'}</td><td>{row.sourceId || '—'}</td><td>{row.status || '—'}</td><td>{[...row.errors, ...(duplicateRows.has(row.rowNumber) ? ['Duplicate in file'] : [])].join('; ') || 'Ready'}</td></tr>)}
          </tbody></table></div>
          {parsed.length > 30 && <p className="muted">Showing first 30 rows. The server validates all {parsed.length.toLocaleString()} rows.</p>}
          <Button icon={Upload} loading={busy} disabled={busy || !!summary || invalidCount === parsed.length} onClick={() => { if (window.confirm("Import up to " + (parsed.length - invalidCount) + " locally valid rows? The server will reject invalid or duplicate records.")) submit(); }}>Import valid rows</Button>
        </>}

        {summary?.rows?.length > 0 && <div className="table-scroll"><table className="table"><thead><tr><th>{t('Row')}</th><th>{t('Result')}</th><th>{t('Reason')}</th></tr></thead><tbody>{summary.rows.map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.imported ? 'Imported' : 'Rejected'}</td><td>{row.message || '—'}</td></tr>)}</tbody></table></div>}
      </div>
    </Modal>
  );
}
