import {useI18n} from '../../i18n/I18nContext';
﻿import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Button } from '../../components/common/Button';
import { auditApi } from '../../api/auditApi';

export default function AuditPage() {
  const {t}=useI18n();
  const [filters, setFilters] = useState({ entityType: '', action: '', from: '', to: '' });
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (nextPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const params = Object.fromEntries(Object.entries({ ...filters, page: nextPage, size: 25 }).filter(([, value]) => value !== ''));
      setResult(await auditApi.list(params));
      setPage(nextPage);
    } catch (cause) { setError(cause); setResult(null); }
    finally { setLoading(false); }
  }, [filters, page]);

  useEffect(() => { load(0); }, []); // Load once; filters are applied by the form.

  const showDetail = async (id) => {
    setError(null);
    try { setSelected(await auditApi.detail(id)); }
    catch (cause) { setError(cause); }
  };

  return <>
    <PageHeader title="Audit History" subtitle="Protected activity history with explicit snapshot availability" />
    <form className="card audit-filters" onSubmit={(event) => { event.preventDefault(); load(0); }}>
      <label>{t('Entity type')}<input value={filters.entityType} onChange={(event) => setFilters({ ...filters, entityType: event.target.value })} /></label>
      <label>{t('Action')}<input value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })} /></label>
      <label>{t('From')}<input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /></label>
      <label>{t('To')}<input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /></label>
      <Button type="submit" loading={loading}>Filter</Button>
    </form>
    {error && <div className="card"><ErrorState error={error} onRetry={() => load(page)} /></div>}
    <section className="card">
      {loading && <p role="status">Loading audit history…</p>}
      {!loading && result?.content?.length ? <div className="table-wrap"><table>
        <thead><tr><th>{t('Time')}</th><th>{t('Actor ID')}</th><th>{t('Action')}</th><th>{t('Entity')}</th><th>{t('Entity ID')}</th><th>{t('Snapshot')}</th><th /></tr></thead>
        <tbody>{result.content.map((entry) => <tr key={entry.id}>
          <td>{entry.timestamp || '—'}</td><td>{entry.actorUserId ?? '—'}</td><td>{entry.action}</td><td>{entry.entityType}</td><td>{entry.entityId ?? '—'}</td>
          <td>{entry.snapshotAvailable ? 'Before/after captured' : 'Historical activity only'}</td>
          <td><Button size="sm" variant="secondary" onClick={() => showDetail(entry.id)}>Details</Button></td>
        </tr>)}</tbody>
      </table></div> : !loading && <EmptyState title="No audit history found" message="No matching activity records were returned." />}
      <div className="audit-pagination">
        <Button size="sm" variant="secondary" disabled={!result || page <= 0 || loading} onClick={() => load(page - 1)}>Previous</Button>
        <span>Page {page + 1} of {Math.max(1, result?.totalPages || 0)} · {result?.totalElements || 0} records</span>
        <Button size="sm" variant="secondary" disabled={!result || page + 1 >= (result?.totalPages || 0) || loading} onClick={() => load(page + 1)}>Next</Button>
      </div>
    </section>
    {selected && <section className="card" aria-live="polite">
      <div className="audit-detail-header"><h2>Activity #{selected.id}</h2><Button size="sm" variant="secondary" onClick={() => setSelected(null)}>Close</Button></div>
      {selected.snapshotAvailable ? <div className="audit-snapshots"><div><h3>{t('Before')}</h3><pre>{JSON.stringify(selected.before, null, 2) ?? 'No prior state (created event)'}</pre></div><div><h3>{t('After')}</h3><pre>{JSON.stringify(selected.after, null, 2) ?? 'No after snapshot'}</pre></div></div> : <p>{selected.historyNote || 'This historical activity has no before-and-after snapshot.'}</p>}
    </section>}
  </>;
}
