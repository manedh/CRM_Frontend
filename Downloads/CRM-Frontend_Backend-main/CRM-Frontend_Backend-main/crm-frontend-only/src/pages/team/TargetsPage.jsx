import {useI18n} from '../../i18n/I18nContext';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { ErrorState } from '../../components/common/ErrorState';
import { employeeApi } from '../../api/employeeApi';
import { queryKeys } from '../../constants/queryKeys';
import { useAuth } from '../../hooks/useAuth';

const currentMonth = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Calcutta',
  year: 'numeric',
  month: '2-digit',
}).format(new Date());

export default function TargetsPage() {
  const {t}=useI18n();
  const { user } = useAuth();
  const canManageTargets = ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEADER'].includes(String(user?.role || '').toUpperCase());
  const [month, setMonth] = useState(currentMonth);
  const [drafts, setDrafts] = useState({});
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.employees.targets({ month }),
    queryFn: () => employeeApi.performanceList({ month }),
    enabled: canManageTargets,
  });
  const save = useMutation({
    mutationFn: ({ id, callsTarget, conversionsTarget }) =>
      employeeApi.saveTarget(id, month, { callsTarget: Number(callsTarget), conversionsTarget: Number(conversionsTarget) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.employees.targets({ month }) }),
  });
  const rows = useMemo(() => query.data || [], [query.data]);
  const setDraft = (id, field, value) => setDrafts((current) => ({
    ...current,
    [id]: { ...current[id], [field]: value },
  }));

  if (!canManageTargets) return <div className="stack"><PageHeader title="Targets" subtitle="Access restricted to administrators" /><div className="card">Only Super Admin and Admin can view employee-wise targets and performance.</div></div>;

  return (
    <div className="stack">
      <PageHeader title="Targets" subtitle="Monthly calls and conversion targets compared with saved CRM activity" />
      <div className="card stack">
        <label className="form-field">
          <span className="form-label">{t('Month')}</span>
          <input className="input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
        {query.isLoading && <div className="state" role="status">Loading saved targets and performance metrics…</div>}
        {query.isError ? <ErrorState error={query.error} onRetry={query.refetch} /> : (
          <div className="table-scroll">
            <table className="table">
              <thead><tr><th>{t('Employee')}</th><th>{t('Assigned')}</th><th>{t('Contacted leads')}</th><th>{t('Pending')}</th><th>{t('Interested')}</th><th>{t('Not interested')}</th><th>{t('Follow-ups due')}</th><th>{t('Calls')}</th><th>{t('Calls target')}</th><th>{t('Call achievement')}</th><th>{t('Conversions')}</th><th>{t('Conversion target')}</th><th>{t('Achievement')}</th><th>{t('Update target')}</th></tr></thead>
              <tbody>
                {rows.map((row) => {
                  const draft = drafts[row.employeeId] || {};
                  return <tr key={row.employeeId}>
                    <td>{row.employeeName}</td><td>{row.assignedLeads}</td><td>{row.contactedLeads}</td><td>{row.pendingLeads}</td><td>{row.interested}</td><td>{row.notInterested}</td><td>{row.followUpsDue}</td><td>{row.callsAttempted}</td>
                    <td><input className="input input-sm" aria-label={t('Calls target')} type="number" min="0" value={draft.callsTarget ?? row.callsTarget} onChange={(event) => setDraft(row.employeeId, 'callsTarget', event.target.value)} /></td>
                    <td>{row.callsAchievementPercent}%</td>
                    <td>{row.conversions}</td>
                    <td><input className="input input-sm" aria-label={t('Conversions target')} type="number" min="0" value={draft.conversionsTarget ?? row.conversionsTarget} onChange={(event) => setDraft(row.employeeId, 'conversionsTarget', event.target.value)} /></td>
                    <td>{row.conversionAchievementPercent}%</td>
                    <td><button className="btn btn-secondary" disabled={save.isPending} onClick={() => save.mutate({ id: row.employeeId, callsTarget: draft.callsTarget ?? row.callsTarget, conversionsTarget: draft.conversionsTarget ?? row.conversionsTarget })}>{t('Save')}</button></td>
                  </tr>;
                })}
                {!query.isLoading && rows.length === 0 && <tr><td colSpan="14">No active employees found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        {save.isError && <div className="alert alert-danger">{save.error?.message || 'Could not save target.'}</div>}
      </div>
    </div>
  );
}
