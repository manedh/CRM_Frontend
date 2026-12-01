import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PermissionRoute } from './PermissionRoute';
import { MainLayout } from '../components/layout/MainLayout';
import { PageLoader } from '../components/common/PageLoader';
import { EmptyState } from '../components/common/EmptyState';
import { P } from '../constants/permissions';
import { ROUTES } from '../constants/routes';

const page = (loader) => lazy(loader);
const Login = page(() => import('../pages/auth/LoginPage'));
const Dashboard = page(() => import('../pages/dashboard/DashboardPage'));
const Profile = page(() => import('../pages/profile/ProfilePage'));
const Leads = page(() => import('../pages/leads/LeadListPage'));
const LeadHistory = page(() => import('../pages/leads/LeadHistoryPage'));
const Lead = page(() => import('../pages/leads/LeadDetailPage'));
const Work = page(() => import('../pages/leads/WorkQueuePage'));
const Dups = page(() => import('../pages/leads/DuplicateQueuePage'));
const Calls = page(() => import('../pages/calls/CallsPage'));
const FollowUps = page(() => import('../pages/followups/FollowUpsPage'));
const Customers = page(() => import('../pages/customers/CustomerListPage'));
const CustomerDetail = page(() => import('../pages/customers/CustomerDetailPage'));
const Apps = page(() => import('../pages/applications/ApplicationListPage'));
const Pipeline = page(() => import('../pages/applications/ApplicationPipelinePage'));
const AppDetail = page(() => import('../pages/applications/ApplicationDetailPage'));
const Docs = page(() => import('../pages/documents/DocumentQueuePage'));
const Deals = page(() => import('../pages/deals/DealListPage'));
const DealDetail = page(() => import('../pages/deals/DealDetailPage'));
const Employees = page(() => import('../pages/team/EmployeeListPage'));
const EmployeeDetail = page(() => import('../pages/team/EmployeeDetailPage'));
const Workload = page(() => import('../pages/team/TeamWorkloadPage'));
const Targets = page(() => import('../pages/team/TargetsPage'));
const MyAttendance = page(() => import('../pages/attendance/MyAttendancePage'));
const TeamAttendance = page(() => import('../pages/attendance/TeamAttendancePage'));
const Reports = page(() => import('../pages/reports/ReportsPage'));
const Notifications = page(() => import('../pages/notifications/NotificationsPage'));
const Audit = page(() => import('../pages/audit/AuditPage'));
const Settings = page(() => import('../pages/settings/SettingsPage'));

// Same permission as the sidebar item, so a hidden menu entry is also a blocked URL.
// (The backend must still enforce this. This is only the friendly "Access denied" screen.)
const guarded = (perm, routes) => (
  <Route element={<PermissionRoute perm={perm} />}>{routes}</Route>
);

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="content"><PageLoader /></div>}>
      <Routes>
        <Route path={ROUTES.LOGIN} element={<Login />} />
        <Route path="/forgot-password" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path={ROUTES.PROFILE} element={<Profile />} />
            <Route path={ROUTES.NOTIFICATIONS} element={<Notifications />} />

            {guarded(P.LEAD_VIEW, <>
              <Route path={ROUTES.LEADS} element={<Leads />} />
              <Route path={ROUTES.LEAD_HISTORY} element={<LeadHistory />} />
              <Route path={ROUTES.LEAD_DETAIL()} element={<Lead />} />
              <Route path={ROUTES.WORK_QUEUE} element={<Work />} />
            </>)}
            {guarded(P.DUPLICATE_MERGE, <Route path={ROUTES.DUPLICATES} element={<Dups />} />)}

            {guarded(P.CALL_CREATE, <Route path={ROUTES.CALLS} element={<Calls />} />)}
            {guarded(P.FOLLOWUP_CREATE, <Route path={ROUTES.FOLLOWUPS} element={<FollowUps />} />)}

            {guarded(P.CUSTOMER_VIEW, <>
              <Route path={ROUTES.CUSTOMERS} element={<Customers />} />
              <Route path={ROUTES.CUSTOMER_DETAIL()} element={<CustomerDetail />} />
            </>)}
            {guarded(P.APPLICATION_VIEW, <>
              <Route path={ROUTES.APPLICATIONS} element={<Apps />} />
              <Route path={ROUTES.PIPELINE} element={<Pipeline />} />
              <Route path={ROUTES.APPLICATION_DETAIL()} element={<AppDetail />} />
            </>)}
            {guarded(P.DOCUMENT_VIEW, <Route path={ROUTES.DOCUMENTS} element={<Docs />} />)}
            {guarded(P.DEAL_VIEW, <>
              <Route path={ROUTES.DEALS} element={<Deals />} />
              <Route path={ROUTES.DEAL_DETAIL()} element={<DealDetail />} />
            </>)}

            {guarded(P.EMPLOYEE_VIEW, <>
              <Route path={ROUTES.EMPLOYEES} element={<Employees />} />
              <Route path={ROUTES.EMPLOYEE_DETAIL()} element={<EmployeeDetail />} />
            </>)}
            {guarded(P.TEAM_VIEW, <>
              <Route path={ROUTES.WORKLOAD} element={<Workload />} />
              <Route path={ROUTES.TARGETS} element={<Targets />} />
            </>)}
            {guarded(P.ATTENDANCE_SELF_VIEW, <Route path={ROUTES.MY_ATTENDANCE} element={<MyAttendance />} />)}
            {guarded(P.ATTENDANCE_TEAM_VIEW, <Route path={ROUTES.TEAM_ATTENDANCE} element={<TeamAttendance />} />)}

            {guarded(P.REPORT_VIEW, <Route path={ROUTES.REPORTS} element={<Reports />} />)}
            {guarded(P.AUDIT_VIEW, <Route path={ROUTES.AUDIT} element={<Audit />} />)}
            {guarded(P.SETTINGS_MANAGE, <Route path={ROUTES.SETTINGS} element={<Settings />} />)}

            <Route path="*" element={<EmptyState title="Page not found" />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to={ROUTES.LOGIN} replace />} />
      </Routes>
    </Suspense>
  );
}
