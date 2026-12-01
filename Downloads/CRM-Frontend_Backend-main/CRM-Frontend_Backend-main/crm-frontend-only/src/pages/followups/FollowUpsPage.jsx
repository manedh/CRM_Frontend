import {useI18n} from '../../i18n/I18nContext';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { DataTable } from '../../components/common/DataTable';
import { Button } from '../../components/common/Button';
import { PermissionGuard } from '../../components/common/PermissionGuard';
import { followUpApi } from '../../api/followUpApi';
import { queryKeys } from '../../constants/queryKeys';
import { P } from '../../constants/permissions';
import { formatDateTime } from '../../utils/formatDate';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { FOLLOWUP_STATUS } from '../../constants/applicationStatuses';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { Pagination } from '../../components/common/Pagination';

const tabs = ['today', 'pending', 'overdue', 'upcoming', 'completed'].map((key) => ({
  key,
  label: key[0].toUpperCase() + key.slice(1),
}));

export default function FollowUpsPage() {
  const {t}=useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const teamView = ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEADER'].includes(String(user?.role || '').toUpperCase());
  const [tab, setTab] = useState(searchParams.get('tab') || 'today');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [notes, setNotes] = useState('');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: teamView ? [...queryKeys.followups.all, 'team', { tab, page }] : queryKeys.followups.my({ tab, page }),
    queryFn: () => teamView ? followUpApi.team({ tab, page, size: 25 }) : followUpApi.my({ tab, page, size: 25 }),
  });
  const followUpRows = query.data?.content || [];
  const complete = useMutation({
    mutationFn: ({ id, outcome }) => followUpApi.complete(id, { outcome }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.followups.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
    },
  });
  const update = useMutation({
    mutationFn: () => followUpApi.update(editing.id, { dueAt: scheduledAt, note: notes }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.followups.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.leads.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
      setEditing(null);
    },
  });
  const cancel = useMutation({
    mutationFn: (id) => followUpApi.cancel(id),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.followups.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
    ]),
  });

  const editRow = (row) => {
    const date = new Date(row.dueAt);
    setScheduledAt(Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setNotes(row.note || '');
    setEditing(row);
  };

  const completeRow = (row) => {
    const outcome = window.prompt(t('Enter the actual follow-up outcome (optional):'));
    if (outcome === null) return;
    complete.mutate({ id: row.id, outcome: outcome.trim() || undefined });
  };

  return (
    <>
      <PageHeader title="Follow-Ups" subtitle="Due, overdue and completed follow-ups" />
      <div className="card">
        <Tabs tabs={tabs} active={tab} onChange={(next) => { setTab(next); setPage(0); setSearchParams({ tab: next }); }} />
        {complete.isError && <div className="state error" role="alert">{complete.error.message}</div>}
        {update.isError && <div className="state error" role="alert">{update.error.message || 'Could not update the follow-up.'}</div>}
        {cancel.isError && <div className="state error" role="alert">{cancel.error.message || 'Could not cancel the follow-up.'}</div>}
        <DataTable
          loading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={followUpRows}
          columns={[
            { key: 'dueAt', header: 'Due', render: (row) => formatDateTime(row.dueAt) },
            {
              key: 'lead',
              header: 'Lead',
              render: (row) => row.lead?.leadNumber || row.leadNumber ||
                (row.leadId ? 'Lead ID ' + row.leadId : 'Lead unavailable'),
            },
            {
              key: 'assignee',
              header: 'Assignee',
              render: (row) => row.assignee?.name || row.assigneeName ||
                (row.assigneeId ? 'Employee ID ' + row.assigneeId : 'Unassigned'),
            },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} map={FOLLOWUP_STATUS} /> },
            { key: 'completionNote', header: 'Note', render: (row) => row.completionNote || row.note || '-', wrap: true },
            {
              key: 'actions',
              header: 'Actions',
              render: (row) => row.status === 'PENDING' && row.id ? (
                <div className="row">
                  <Button variant="secondary" size="sm" onClick={() => editRow(row)}>Reschedule / edit</Button>
                  <PermissionGuard perm={P.FOLLOWUP_COMPLETE}>
                    <Button variant="secondary" size="sm" disabled={complete.isPending} onClick={() => completeRow(row)}>Complete</Button>
                  </PermissionGuard>
                  <Button variant="secondary" size="sm" disabled={cancel.isPending} onClick={() => {
                    if (window.confirm(t('Cancel this follow-up? Its reminders will be cleared.'))) cancel.mutate(row.id);
                  }}>Cancel</Button>
                </div>
              ) : null,
            },
          ]}
        />
        <Pagination {...query.data} onPage={setPage} />
      </div>
      <Modal open={Boolean(editing)} onClose={() => !update.isPending && setEditing(null)} title="Edit follow-up">
        {editing && <form className="stack" onSubmit={(event) => { event.preventDefault(); update.mutate(); }}>
          <p className="muted">{editing.lead?.leadNumber || editing.leadNumber || `Lead ${editing.leadId || ''}`}</p>
          <FormField label="Follow-up date and time" required>
            <Input type="datetime-local" required value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} />
          </FormField>
          <FormField label="Notes"><Input multiline rows={3} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} /></FormField>
          <div className="row">
            <Button type="button" variant="secondary" disabled={update.isPending} onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={update.isPending}>Save changes</Button>
          </div>
        </form>}
      </Modal>
    </>
  );
}
