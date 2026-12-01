import {useI18n} from '../../i18n/I18nContext';
import { useQuery } from '@tanstack/react-query';
import {
  UsersRound, UserCheck, UserPlus, HeartHandshake, CalendarClock,
  Phone, BadgeCheck, ClipboardList, CheckCircle2, TrendingUp
} from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader';
import { MetricCard } from '../../components/common/MetricCard';
import { Card } from '../../components/common/Tabs';
import { DataTable } from '../../components/common/DataTable';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { dashboardApi } from '../../api/dashboardApi';
import { attendanceApi } from '../../api/attendanceApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { queryKeys } from '../../constants/queryKeys';
import { DASHBOARD_BY_ROLE, ROLE_LABELS } from '../../constants/roles';
import { P } from '../../constants/permissions';
import { ROUTES } from '../../constants/routes';
import { formatDateTime } from '../../utils/formatDate';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const currentBusinessMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date());

export default function DashboardPage() {
  const {t}=useI18n();
  const { user } = useAuth();
  const { can } = usePermission();
  const mode = DASHBOARD_BY_ROLE[user?.role] || 'employee';
  const adminView = mode === 'admin';
  const teamView = mode === 'team';
  const q = useQuery({ queryKey: [...queryKeys.dashboard[mode]({}), user?.role], queryFn: () => dashboardApi.forRole(user?.role, {}), enabled: Boolean(user?.role) });
  const performanceMonth = currentBusinessMonth();
  const employeePerformance = useQuery({
    queryKey: ['employees', 'team-performance', performanceMonth],
    queryFn: () => employeeApi.performanceList({ month: performanceMonth }),
    enabled: user?.role === 'SUPER_ADMIN',
  });
  const attendance = useQuery({
    queryKey: queryKeys.attendance.team({}),
    queryFn: () => attendanceApi.team({ size: 10000 }),
    enabled: (adminView || teamView) && can(P.ATTENDANCE_TEAM_VIEW),
    refetchInterval: 60_000,
  });

  const d = q.data || {};
  const k = d.kpis || {};
  const attendanceRows = attendance.data?.content || [];
  const onlineCount = attendanceRows.filter((row) => row.status === 'ONLINE').length;
  const presentTodayCount = attendanceRows.filter((row) => row.presentToday).length;
  const todayFollowUps = new URLSearchParams({ tab: 'today' }).toString();
  const pendingFollowUps = new URLSearchParams({ tab: 'pending' }).toString();
  const todayCalls = new URLSearchParams({ period: 'today' }).toString();
  const interestedLeads = new URLSearchParams({ status: 'INTERESTED' }).toString();
  const newLeads = new URLSearchParams({ status: 'NEW' }).toString();
  const pendingLeads = new URLSearchParams({ pending: 'true' }).toString();
  const assignedLeads = new URLSearchParams({ owner: 'me' }).toString();
  const conversions = new URLSearchParams({ status: 'DISBURSED' }).toString();
  const presentToday = new URLSearchParams({ from: today(), to: today(), presentOnly: 'true' }).toString();

  return <>
    <PageHeader
      title="Dashboard"
      subtitle={`${t(adminView ? 'Management' : teamView ? 'Team' : 'Employee')} ${t('operational overview')} | ${user?.username || user?.name || 'User'} | ${t(ROLE_LABELS[user?.role] || user?.role || 'Role unavailable')} | ${t('Latest login')} ${user?.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'No login recorded'}`}
    />
    <div className="kpi-grid">
      {adminView ? <>
        {can(P.ATTENDANCE_TEAM_VIEW) && <>
          <MetricCard label="Online Employees" value={onlineCount} icon={UsersRound} tone="success" to={`${ROUTES.TEAM_ATTENDANCE}?status=ONLINE`} />
          <MetricCard label="Present Today" value={presentTodayCount} icon={UserCheck} to={`${ROUTES.TEAM_ATTENDANCE}?${presentToday}`} />
        </>}
        <MetricCard label="New Leads" value={k.newLeads} icon={UserPlus} to={`${ROUTES.LEADS}?${newLeads}`} />
        <MetricCard label="Pending Leads" value={k.pendingLeads} icon={ClipboardList} to={`${ROUTES.LEADS}?${pendingLeads}`} />
        <MetricCard label="Interested Leads" value={k.interestedLeads} icon={HeartHandshake} tone="success" to={`${ROUTES.LEADS}?${interestedLeads}`} />
        <MetricCard label="Today's Follow-ups" value={k.followUpsDue} icon={CalendarClock} to={`${ROUTES.FOLLOWUPS}?${todayFollowUps}`} />
        <MetricCard label="Today's Calls" value={k.callsToday} icon={Phone} to={`${ROUTES.CALLS}?${todayCalls}`} />
        <MetricCard label="Disbursed Loans" value={k.disbursedLoans} icon={BadgeCheck} tone="success" to={`${ROUTES.APPLICATIONS}?${conversions}`} />
      </> : teamView ? <>
        {can(P.ATTENDANCE_TEAM_VIEW) && <>
          <MetricCard label="Online Now" value={onlineCount} icon={UsersRound} tone="success" to={`${ROUTES.TEAM_ATTENDANCE}?status=ONLINE`} />
          <MetricCard label="Present Today" value={presentTodayCount} icon={UserCheck} to={`${ROUTES.TEAM_ATTENDANCE}?${presentToday}`} />
        </>}
        <MetricCard label="New Leads" value={k.newLeads} to={ROUTES.LEADS} />
        <MetricCard label="Unassigned" value={k.unassignedLeads} tone="warning" to={ROUTES.WORK_QUEUE} />
        <MetricCard label="SLA Breached" value={k.slaBreached} tone="danger" />
        <MetricCard label="Follow-Ups Due" value={k.followUpsDue} />
        <MetricCard label="Applications Pending" value={k.applicationsPending} />
        <MetricCard label="Disbursed" value={k.disbursedAmount} tone="success" />
        <MetricCard label="Conversions" value={k.conversions} tone="success" />
      </> : <>
        <MetricCard label="Today's Calls" value={k.callsToday} icon={Phone} to={`${ROUTES.CALLS}?${todayCalls}`} />
        <MetricCard label="Assigned Leads" value={k.myLeads} icon={ClipboardList} to={`${ROUTES.LEADS}?${assignedLeads}`} />
        <MetricCard label="Pending Leads" value={k.pendingLeads} icon={ClipboardList} tone="warning" to={`${ROUTES.LEADS}?${pendingLeads}`} />
        <MetricCard label="Interested Leads" value={k.interestedLeads} icon={HeartHandshake} tone="success" to={`${ROUTES.LEADS}?${interestedLeads}`} />
        <MetricCard label="Today's Follow-ups" value={k.followUpsDue} icon={CalendarClock} to={`${ROUTES.FOLLOWUPS}?${todayFollowUps}`} />
        <MetricCard label="Pending Follow-ups" value={k.pendingFollowUps} icon={CheckCircle2} to={`${ROUTES.FOLLOWUPS}?${pendingFollowUps}`} />
        <MetricCard label="Conversions" value={k.disbursedLoans} icon={TrendingUp} tone="success" to={`${ROUTES.APPLICATIONS}?status=DISBURSED&assignedToMe=true`} />
      </>}
    </div>
    {user?.role === 'SUPER_ADMIN' && <Card title={`Employee Performance · ${performanceMonth}`}>
      {employeePerformance.isLoading ? <div className="state" role="status">Loading employee performance...</div>
        : employeePerformance.isError ? <div className="state error" role="alert">{employeePerformance.error?.message || 'Could not load employee performance.'}</div>
          : employeePerformance.data?.length ? <div className="chart-box"><ResponsiveContainer><BarChart data={employeePerformance.data} margin={{ bottom: 28 }}>
            <XAxis dataKey="employeeName" angle={-25} textAnchor="end" interval={0} height={54} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="callsAttempted" name="Calls" fill="var(--primary)" />
            <Bar dataKey="conversions" name="Conversions" fill="var(--success)" />
          </BarChart></ResponsiveContainer></div>
          : <div className="state">No employee performance data for this month.</div>}
    </Card>}
    {mode !== 'admin' && <>
      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <Card title="Lead Funnel"><div className="chart-box"><ResponsiveContainer><BarChart data={d.funnel || []}><XAxis dataKey="stage" hide /><YAxis /><Tooltip /><Bar dataKey="value" fill="var(--primary)" /></BarChart></ResponsiveContainer></div></Card>
        <Card title="Conversion Trend"><div className="chart-box"><ResponsiveContainer><LineChart data={d.conversionTrend || []}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="period" /><YAxis /><Tooltip /><Line dataKey="leads" stroke="var(--info)" /><Line dataKey="conversions" stroke="var(--primary)" /></LineChart></ResponsiveContainer></div></Card>
      </div>
      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <Card title="Lead Source Breakdown"><DataTable columns={[{ key: 'name', header: 'Source' }, { key: 'value', header: 'Leads' }]} rows={(d.sourceBreakdown || []).map((x, i) => ({ id: i, ...x }))} /></Card>
        <Card title="SLA Alerts"><DataTable columns={[{ key: 'leadNumber', header: 'Lead #' }, { key: 'customerName', header: 'Customer' }, { key: 'nextAction', header: 'Next Action' }]} rows={d.slaAlerts || []} /></Card>
      </div>
    </>}
    {q.isLoading && <div className="state" role="status">Loading dashboard...</div>}
    {attendance.isLoading && (adminView || teamView) && can(P.ATTENDANCE_TEAM_VIEW) && <div className="state" role="status">Loading attendance metricsÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</div>}
    {attendance.isError && (adminView || teamView) && can(P.ATTENDANCE_TEAM_VIEW) && <div className="state error" role="alert">{attendance.error?.message || 'Could not load attendance metrics.'}</div>}
    {q.isError && <div className="state error" role="alert">{q.error?.message || 'Could not load dashboard data.'}</div>}
  </>;
}
