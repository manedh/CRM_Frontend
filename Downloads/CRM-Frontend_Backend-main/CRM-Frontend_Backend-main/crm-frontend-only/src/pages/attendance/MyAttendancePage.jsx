import { useQuery } from '@tanstack/react-query';
import { Clock3, LogIn, LogOut, Activity } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { MetricCard } from '../../components/common/MetricCard';
import { Card } from '../../components/common/Tabs';
import { DataTable } from '../../components/common/DataTable';
import { QueryBoundary } from '../../components/common/QueryBoundary';
import { Badge } from '../../components/badges/StatusBadge';
import { attendanceApi } from '../../api/attendanceApi';
import { queryKeys } from '../../constants/queryKeys';
import { formatDate, formatTime, formatDateTime, formatDurationMinutes } from '../../utils/formatDate';

const tone = { ONLINE: 'success', IDLE: 'warning', OFFLINE: 'neutral' };
const columns = [
  { key: 'date', header: 'Date', render: (r) => formatDate(`${r.date}T00:00:00Z`) },
  { key: 'firstLogin', header: 'First Login', render: (r) => formatTime(r.firstLogin) },
  { key: 'lastLogout', header: 'Last Logout', render: (r) => formatTime(r.lastLogout) },
  { key: 'totalActiveMinutes', header: 'Active Time', render: (r) => formatDurationMinutes(r.totalActiveMinutes) },
  { key: 'sessionCount', header: 'Sessions' },
];

export default function MyAttendancePage() {
  const q = useQuery({ queryKey: queryKeys.attendance.my({ days: 14 }), queryFn: () => attendanceApi.my({ days: 14 }), refetchInterval: 60_000 });
  return <div className="stack">
    <PageHeader title="Attendance" subtitle={'CRM login, logout and active-time history \u00b7 Asia/Kolkata'} />
    <QueryBoundary query={q}>
      {(d) => <>
        <div className="kpi-grid">
          <MetricCard label="First Login Today" value={formatTime(d.today.firstLogin)} format={(v) => v} icon={LogIn} />
          <MetricCard label="Last Logout" value={formatTime(d.today.lastLogout)} format={(v) => v} icon={LogOut} />
          <MetricCard label="Active Time" value={formatDurationMinutes(d.today.totalActiveMinutes)} format={(v) => v} icon={Clock3} />
          <MetricCard label="Sessions Today" value={d.today.sessionCount} icon={Activity} />
        </div>
        <Card title="Current Presence" actions={<Badge tone={tone[d.today.status] || 'neutral'} dot>{d.today.status}</Badge>}>
          <div className="muted">Last activity: {formatDateTime(d.today.lastActivity)}</div>
        </Card>
        <Card title="Attendance History">
          <DataTable columns={columns} rows={(d.history || []).map((r, i) => ({ id: `${r.date}-${i}`, ...r }))} />
        </Card>
      </>}
    </QueryBoundary>
  </div>;
}
