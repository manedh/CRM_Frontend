import {useI18n} from '../../i18n/I18nContext';
import { useCallback, useEffect, useState } from 'react';
import { Download, RotateCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Button } from '../../components/common/Button';
import { reportApi, REPORT_TYPES } from '../../api/reportApi';

const day = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const initialTo = day(new Date());
const initialFrom = day(new Date(Date.now() - 29 * 86400000));

export default function ReportsPage() {
  const {t}=useI18n();
  const [type, setType] = useState('summary');
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await reportApi.run(type, { from, to }));
    } catch (cause) {
      setError(cause);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [type, from, to]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    setError(null);
    try { await reportApi.export(type, { from, to }); }
    catch (cause) { setError(cause); }
    finally { setExporting(false); }
  };

  return <>
    <PageHeader title="Reports" subtitle="Operational reports generated from CRM records" />
    <form className="card report-filters" onSubmit={(event) => { event.preventDefault(); load(); }}>
      <label>{t('Report')}
        <select value={type} onChange={(event) => setType(event.target.value)}>
          {REPORT_TYPES.map((item) => <option key={item.id} value={item.id}>{t(item.label)}</option>)}
        </select>
      </label>
      <label>{t('From')}<input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>{t('To')}<input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label>
      <div className="report-actions">
        <Button type="submit" loading={loading} icon={RotateCw}>Run report</Button>
        <Button type="button" variant="secondary" loading={exporting} disabled={!result} icon={Download} onClick={exportCsv}>Export CSV</Button>
      </div>
    </form>
    {error && <div className="card"><ErrorState error={error} onRetry={load} /></div>}
    {loading && <div className="card"><p role="status">Loading report…</p></div>}
    {!loading && result && <>
      {Object.entries(result.summary || {}).length > 0 && <section className="card report-summary" aria-label="Report summary">
        {Object.entries(result.summary || {}).map(([label, value]) => (
          <div className="report-metric" key={label}><span>{label.replace(/([A-Z])/g, ' $1')}</span><strong>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</strong></div>
        ))}
      </section>}
      {Number(result.summary?.totalRecords) > Number(result.summary?.rowsReturned) && <div className="alert alert-warning" role="status">Showing the first {result.summary.rowsReturned} of {result.summary.totalRecords} rows. Narrow the date range to review a smaller result set.</div>}
      <section className="card">
        <h2>{t(REPORT_TYPES.find((item) => item.id === type)?.label)} · {result.from || from} to {result.to || to}</h2>
        {result.rows?.length && result.columns?.length ? <div className="table-wrap"><table className="report-table">
          <thead><tr>{result.columns.map((column) => <th key={column}>{t(column)}</th>)}</tr></thead>
          <tbody>{result.rows.map((row, index) => <tr key={row.leadId || row.applicationId || row.employeeId || row.sessionId || row.followUpId || row.metric || index}>
            {result.columns.map((column) => <td key={column}>{row[column] == null ? '—' : String(row[column])}</td>)}
          </tr>)}</tbody>
        </table></div> : <EmptyState title="No records in this date range" message="The selected report contains no matching CRM records." />}
      </section>
    </>}
  </>;
}
