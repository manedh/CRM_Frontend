import {useI18n} from '../../i18n/I18nContext';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Trash2 } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Pagination } from '../../components/common/Pagination';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { Select } from '../../components/common/Select';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmployeeCreateModal } from '../../components/employees/EmployeeCreateModal';
import { dashboardApi } from '../../api/dashboardApi';
import { mergeEmployeeWorkload } from '../../utils/mergeEmployeeWorkload';
import { employeeApi } from '../../api/employeeApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { paginateList } from '../../utils/paginateList';
import { useToast } from '../../hooks/useToast';
import { ROLE_LABELS } from '../../constants/roles';

const PENDING_EMPLOYEE_DELETES_KEY = 'crm.pendingEmployeeDeletes';
const loadPendingEmployeeDeletes = () => {
  try {
    return new Set(JSON.parse(window.sessionStorage.getItem(PENDING_EMPLOYEE_DELETES_KEY) || '[]').map(String));
  } catch {
    return new Set();
  }
};

export default function EmployeeListPage() {
  const {t}=useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [registrationRoles, setRegistrationRoles] = useState({});
  const [pendingDelete, setPendingDelete] = useState(null);
  const [uncertainDeleteIds, setUncertainDeleteIds] = useState(loadPendingEmployeeDeletes);
  const deleteOutcomeUnknown = pendingDelete != null && uncertainDeleteIds.has(String(pendingDelete.id));
  const canCreate = ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
  const canReview = ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
  const canDelete = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';
  const params = { page, size: 25 };
  const query = useQuery({
    queryKey: queryKeys.employees.list({}),
    queryFn: employeeApi.list,
    placeholderData: keepPreviousData,
  });
  const workload = useQuery({
    queryKey: queryKeys.dashboard.workload,
    queryFn: dashboardApi.workload,
    retry: false,
  });
  const pageData = paginateList(mergeEmployeeWorkload(query.data, workload.data), params);
  const requests = useQuery({
    queryKey: [...queryKeys.employees.all, 'registration-requests'],
    queryFn: employeeApi.registrationRequests,
    enabled: canReview,
  });
  const availableRoles = useQuery({
    queryKey: [...queryKeys.employees.all, 'registration-roles', user?.role],
    queryFn: employeeApi.registrationRoles,
    enabled: canReview,
  });
  const refreshEmployees = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      queryClient.invalidateQueries({ queryKey: [...queryKeys.employees.all, 'registration-requests'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.options }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.workload }),
    ]);
  };
  const updateUncertainDeleteIds = (update) => setUncertainDeleteIds((current) => {
    const next = update(new Set(current));
    try { window.sessionStorage.setItem(PENDING_EMPLOYEE_DELETES_KEY, JSON.stringify([...next])); } catch { /* Keep in-memory protection if storage is unavailable. */ }
    return next;
  });
  const approve = useMutation({
    mutationFn: ({ id, role }) => employeeApi.approveRegistration(id, role),
    onSuccess: async (employee) => { await refreshEmployees(); toast.success(`Approved as ${employee.employeeCode}`); },
    onError: (error) => toast.error(error.message || 'Registration could not be approved.'),
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }) => employeeApi.rejectRegistration(id, reason),
    onSuccess: async () => { await refreshEmployees(); toast.success('Registration rejected'); },
    onError: (error) => toast.error(error.message || 'Registration could not be rejected.'),
  });
  const remove = useMutation({
    mutationFn: (employee) => employeeApi.permanentlyDelete(employee.id),
    onSuccess: async (_result, employee) => {
      await refreshEmployees();
      updateUncertainDeleteIds((ids) => { ids.delete(String(employee.id)); return ids; });
      setPendingDelete(null);
      toast.success('Employee account permanently removed');
    },
    onError: (error, employee) => {
      // A timeout, network error, or server error can happen after the server
      // committed. Require a read before making the destructive action repeatable.
      if (!error.status || error.status >= 500) {
        updateUncertainDeleteIds((ids) => ids.add(String(employee.id)));
        toast.error('The delete result is unknown. Check the employee record before any retry.');
        return;
      }
      toast.error(error.message || 'Employee could not be removed.');
    },
  });
  const verifyDelete = useMutation({
    mutationFn: (employee) => employeeApi.get(employee.id),
    onSuccess: () => {
      // A visible record does not prove that the original request cannot still
      // commit. Keep retries disabled for this session until deletion is observed.
      toast.error('The employee record still exists at this check. No retry was sent; check again later or ask an administrator to verify the operation.');
    },
    onError: async (error, employee) => {
      if (error.status === 404) {
        await refreshEmployees();
        updateUncertainDeleteIds((ids) => { ids.delete(String(employee.id)); return ids; });
        setPendingDelete(null);
        toast.success('The employee account was removed; the earlier response was delayed.');
        return;
      }
      toast.error('Could not confirm the delete result. Check again before retrying.');
    },
  });
  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (deleteOutcomeUnknown) verifyDelete.mutate(pendingDelete);
    else remove.mutate(pendingDelete);
  };

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle="Team members and current workload"
        actions={canCreate && <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>Add Employee</Button>}
      />
      <div className="card">
        {canReview && (
          <section aria-label="Employee registration requests" style={{ marginBottom: 24 }}>
            <h3>{t('Registration requests')}</h3>
            {requests.isLoading ? <div className="state">Loading requests…</div>
              : requests.isError ? <div className="state error" role="alert">Could not load registration requests. {requests.error?.message}</div>
                : requests.data?.length ? <div className="stack">
                  {requests.data.map((request) => {
                    const role = registrationRoles[request.id] || (availableRoles.data || [])[0] || '';
                    return <div key={request.id} className="row" style={{ justifyContent: 'space-between', gap: 12, padding: 12, border: '1px solid var(--border)', borderRadius: 8, flexWrap: 'wrap' }}>
                      <div><strong>{request.username}</strong><div className="muted">{request.email} · {new Date(request.registeredAt).toLocaleString()}</div><div className="cell-sub">Pending approval</div></div>
                      <div className="row" style={{ gap: 8 }}>
                        <Select aria-label={`Role for ${request.username}`} value={role} options={(availableRoles.data || []).map((value) => ({ value, label: ROLE_LABELS[value] || value }))} onChange={(event) => setRegistrationRoles((current) => ({ ...current, [request.id]: event.target.value }))} />
                        <Button disabled={!role || approve.isPending || availableRoles.isError} loading={approve.isPending} onClick={() => approve.mutate({ id: request.id, role })}>Approve</Button>
                        <Button variant="danger" disabled={reject.isPending} onClick={() => { const reason = window.prompt(t('Reason for rejecting {name}?',{name:request.username})); if (reason?.trim()) reject.mutate({ id: request.id, reason: reason.trim() }); }}>Reject</Button>
                      </div>
                    </div>;
                  })}
                </div> : <div className="muted">{t('No pending registration requests.')}</div>}
          </section>
        )}
        {workload.isLoading && <p className="muted" role="status">{t('Loading workload metrics...')}</p>}
        {workload.isError && <div role="alert" className="row wrap"><span>{t('Employee details are available. Workload metrics could not be loaded.')}</span><Button variant="secondary" onClick={() => workload.refetch()}>{t('Retry workload')}</Button></div>}
        <DataTable
          loading={query.isLoading}
          error={query.error}
          onRetry={query.refetch}
          rows={pageData.content}
          onRowClick={(row) => navigate(ROUTES.EMPLOYEE_DETAIL(row.id))}
          columns={[
            { key: 'code', header: 'Employee Code' },
            { key: 'name', header: 'Name' },
            { key: 'username', header: 'Username' },
            { key: 'email', header: 'Email' },
            { key: 'role', header: 'Role' },
            { key: 'department', header: 'Department' },
            { key: 'designation', header: 'Designation' },
            { key: 'phone', header: 'Phone' },
            { key: 'assignedLeads', header: 'Assigned' },
            { key: 'dueToday', header: 'Due Today' },
            { key: 'overdue', header: 'Overdue' },
            { key: 'slaBreached', header: 'SLA Breached' },
            { key: 'callsToday', header: 'Calls Today' },
            { key: 'active', header: 'Status', render: (row) => row.accountStatus || (row.active ? 'Active' : 'Inactive') },
            ...(canDelete ? [{ key: 'actions', header: 'Actions', render: (row) => <Button variant="danger" size="sm" icon={Trash2} disabled={row.role === 'SUPER_ADMIN' || String(row.id) === String(user?.id)} aria-label={`Permanently delete ${row.username}`} onClick={(event) => { event.stopPropagation(); setPendingDelete(row); }}>Delete</Button> }] : []),
          ]}
        />
        {!query.isError && <Pagination {...pageData} onPage={setPage} />}
      </div>
      {canCreate && (
        <EmployeeCreateModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={() => setCreateOpen(false)}
        />
      )}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Permanently delete employee?"
        message={pendingDelete ? `${deleteOutcomeUnknown ? 'The previous request may still have completed. Check its status before retrying. ' : 'This removes the account and personal details while retaining anonymized business history. '}Employee ID: ${pendingDelete.code}; username: ${pendingDelete.username}. This action cannot be undone.` : ''}
        confirmLabel={deleteOutcomeUnknown ? 'Check deletion status' : 'Permanently delete'}
        danger
        loading={remove.isPending || verifyDelete.isPending}
        onClose={() => !(remove.isPending || verifyDelete.isPending) && setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
