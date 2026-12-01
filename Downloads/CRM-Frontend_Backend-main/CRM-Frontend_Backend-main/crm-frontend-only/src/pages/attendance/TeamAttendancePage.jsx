import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Download, UsersRound } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { FilterBar } from '../../components/common/FilterBar';
import { DataTable } from '../../components/common/DataTable';
import { Pagination } from '../../components/common/Pagination';
import { Button } from '../../components/common/Button';
import { PermissionGuard } from '../../components/common/PermissionGuard';
import { Badge } from '../../components/badges/StatusBadge';
import { attendanceApi } from '../../api/attendanceApi';
import { queryKeys } from '../../constants/queryKeys';
import { P } from '../../constants/permissions';
import { usePagination } from '../../hooks/usePagination';
import { useMasterOptions, useEmployeeOptions } from '../../hooks/useMasterData';
import { useToast } from '../../hooks/useToast';
import { formatTime, formatDateTime, formatDurationMinutes } from '../../utils/formatDate';

const tones = { ONLINE: 'success', IDLE: 'warning', OFFLINE: 'neutral' };
export default function TeamAttendancePage() {
  const { params, update, reset, setPage, setSize, setSort } = usePagination({ size: 25, sort: 'lastActivity,desc' });
  const toast = useToast();
  const departments = useMasterOptions('departments').map((o) => ({ value: o.label, label: o.label }));
  const employees = useEmployeeOptions();
  const q = useQuery({ queryKey: queryKeys.attendance.team(params), queryFn: () => attendanceApi.team(params), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  const filters = [
    { key: 'from', label: 'From', type: 'date' }, { key: 'to', label: 'To', type: 'date' },
    { key: 'department', label: 'Department', options: departments }, { key: 'employee', label: 'Employee', options: employees },
    { key: 'status', label: 'Status', options: ['ONLINE','IDLE','OFFLINE'].map((x) => ({ value: x, label: x })) },
  ];
  const columns = [
    { key: 'employee', header: 'Employee', sortable: true, sortKey: 'employee.name', render: (r) => <><div className="cell-strong">{r.employee?.name}</div><div className="cell-sub">{r.role}</div></> },
    { key: 'department', header: 'Department', sortable: true },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={tones[r.status] || 'neutral'} dot>{r.status}</Badge> },
    { key: 'firstLogin', header: 'First Login', render: (r) => formatTime(r.firstLogin) },
    { key: 'lastLogout', header: 'Last Logout', render: (r) => formatTime(r.lastLogout) },
    { key: 'totalActiveMinutes', header: 'Active Time', render: (r) => formatDurationMinutes(r.totalActiveMinutes) },
    { key: 'lastActivity', header: 'Last Activity', sortable: true, render: (r) => formatDateTime(r.lastActivity) },
  ];
  const exportCsv = async () => { try { await attendanceApi.exportTeam(params); } catch (e) { toast.error(e.message); } };
  return <div className="stack">
    <PageHeader title="Team Attendance" subtitle="CRM presence and session activity · Asia/Kolkata"
      actions={<PermissionGuard perm={P.REPORT_EXPORT}><Button variant="secondary" icon={Download} onClick={exportCsv}>Export CSV</Button></PermissionGuard>} />
    <div className="card">
      <FilterBar search searchPlaceholder="Employee or department" filters={filters} values={params} onChange={update} onReset={reset}>
        <span className="badge tone-info"><UsersRound size={13}/> Live presence</span>
      </FilterBar>
      <DataTable columns={columns} rows={q.data?.content || []} loading={q.isLoading} error={q.error} onRetry={q.refetch} sort={params.sort} onSort={setSort} testId="team-attendance-table" />
      <Pagination {...q.data} onPage={setPage} onSize={setSize} />
    </div>
  </div>;
}
