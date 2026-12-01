import { useParams } from 'react-router-dom';
import { useState } from 'react';
import { usePermission } from '../../hooks/usePermission';
import { P } from '../../constants/permissions';
import { EmployeeEditModal } from '../../components/employees/EmployeeEditModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { ErrorState } from '../../components/common/ErrorState';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, KeyValue } from '../../components/common/Tabs';
import { MetricCard } from '../../components/common/MetricCard';
import { ActivityTimeline } from '../../components/common/ActivityTimeline';
import { Badge } from '../../components/badges/StatusBadge';
import { employeeApi } from '../../api/employeeApi';
import { attendanceApi } from '../../api/attendanceApi';
import { queryKeys } from '../../constants/queryKeys';
import { formatDate, formatTime, formatDateTime, formatDurationMinutes } from '../../utils/formatDate';

const presenceTone = { ONLINE: 'success', IDLE: 'warning', OFFLINE: 'neutral' };
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Calcutta' }).format(new Date());

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { can } = usePermission();
  const [editing, setEditing] = useState(false);
  const qc = useQueryClient();
  const changeStatus = useMutation({ mutationFn: (active) => employeeApi.setStatus(id, active), onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.employees.all }) });
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.detail(id),
    queryFn: () => employeeApi.get(id),
  });
  const performanceQuery = useQuery({
    queryKey: queryKeys.employees.performance(id, {}),
    queryFn: () => employeeApi.performance(id, {}),
  });
  const fallbackAttendance = useQuery({
    queryKey: queryKeys.attendance.team({ employee: id, date: todayKey() }),
    queryFn: () => attendanceApi.team({
      employee: id,
      from: todayKey(),
      to: todayKey(),
      page: 0,
      size: 1,
    }),
    enabled: can(P.ATTENDANCE_TEAM_VIEW) && !performanceQuery.data?.attendance,
  });
  const employee = employeeQuery.data;

  if (employeeQuery.isError) return <ErrorState error={employeeQuery.error} onRetry={employeeQuery.refetch} />;
  if (!employee) return <div className="state">Loading employee...</div>;

  const metrics = performanceQuery.data || {};
  const attendance = metrics.attendance || fallbackAttendance.data?.content?.[0] || {};
  const role = employee.role || employee.designation || '';
  const subtitle = [employee.code, role].filter(Boolean).join(' · ');
  const canManageEmployee = can(P.EMPLOYEE_MANAGE) || (can(P.TEAM_EMPLOYEE_MANAGE) && employee.role === 'EMPLOYEE' && String(employee.managerId) === String(user?.id));

  return (
    <div className="stack">
      <PageHeader title={employee.name} subtitle={subtitle} actions={canManageEmployee && employee.role !== 'SUPER_ADMIN' ? <div className="row"><Button variant="secondary" onClick={() => setEditing(true)}>Edit employee</Button><Button variant="secondary" disabled={String(employee.id) === String(user?.id)} loading={changeStatus.isPending} onClick={() => changeStatus.mutate(!employee.active)}>{employee.active ? 'Deactivate account' : 'Activate account'}</Button></div> : null} />
      {editing && <EmployeeEditModal employee={employee} onClose={() => setEditing(false)} />}
      {changeStatus.isError && <p role="alert" className="text-danger">{changeStatus.error.message}</p>}
      <Card title="Profile">
        <KeyValue items={[
          ['Phone', employee.phone],
          ['Department', employee.department],
          ['Designation', employee.designation],
          ['Manager ID', employee.managerId],
          ['Joining Date', employee.joiningDate ? formatDate(employee.joiningDate) : null],
          ['Status', employee.active ? 'Active' : 'Inactive'],
        ]} />
      </Card>
      <Card title="Today’s CRM Attendance" actions={<Badge tone={presenceTone[attendance.status] || 'neutral'} dot>{attendance.status || 'No attendance data'}</Badge>}>
        {fallbackAttendance.isError && performanceQuery.isError
          ? <ErrorState error={fallbackAttendance.error} onRetry={fallbackAttendance.refetch} />
          : <KeyValue items={[
              ['First Login', formatTime(attendance.firstLogin)],
              ['Last Logout', formatTime(attendance.lastLogout)],
              ['Active Time', formatDurationMinutes(attendance.totalActiveMinutes)],
              ['Sessions', attendance.sessionCount ?? null],
              ['Last Activity', formatDateTime(attendance.lastActivity)],
            ]} />}
      </Card>
      {performanceQuery.isLoading
        ? <div className="state">Loading performance...</div>
        : performanceQuery.isError
          ? <ErrorState error={performanceQuery.error} onRetry={performanceQuery.refetch} />
          : <div className="kpi-grid">
              <MetricCard label="Assigned Leads" value={metrics.assignedLeads ?? '—'} />
              <MetricCard label="Worked Leads" value={metrics.workedLeads ?? '—'} />
              <MetricCard label="Calls Attempted" value={metrics.callsAttempted ?? '—'} />
              <MetricCard label="Conversions" value={metrics.conversions ?? '—'} tone="success" />
            </div>}
      <Card title="Recent Activity">
        {performanceQuery.isError
          ? <ErrorState error={performanceQuery.error} onRetry={performanceQuery.refetch} />
          : <ActivityTimeline events={metrics.recentActivity || []} />}
      </Card>
    </div>
  );
}
