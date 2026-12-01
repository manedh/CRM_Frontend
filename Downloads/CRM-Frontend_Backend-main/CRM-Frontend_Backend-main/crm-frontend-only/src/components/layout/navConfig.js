import { LayoutDashboard, Users, ListTodo, Copy, Phone, CalendarClock, UserSquare, FileText, KanbanSquare, FolderCheck, Handshake, UserCog, Gauge, Target, Clock3, UsersRound, BarChart3, Bell, ShieldCheck, Settings, History } from 'lucide-react';
import { P } from '../../constants/permissions.js';
import { ROUTES } from '../../constants/routes.js';

export const NAV = [
  { items: [{ label: 'Dashboard', to: ROUTES.DASHBOARD, icon: LayoutDashboard, end: true }] },
  { group: 'Sales', items: [
    { label: 'Leads', to: ROUTES.LEADS, icon: Users, perm: P.LEAD_VIEW, end: true },
    { label: 'Lead History', to: ROUTES.LEAD_HISTORY, icon: History, perm: P.LEAD_VIEW },
    { label: 'Work Queue', to: ROUTES.WORK_QUEUE, icon: ListTodo, perm: P.LEAD_VIEW },
    { label: 'Duplicate Queue', to: ROUTES.DUPLICATES, icon: Copy, perm: P.DUPLICATE_MERGE },
  ] },
  { group: 'Activities', items: [
    { label: 'Calls', to: ROUTES.CALLS, icon: Phone, perm: P.CALL_CREATE },
    { label: 'Follow-Ups', to: ROUTES.FOLLOWUPS, icon: CalendarClock, perm: P.FOLLOWUP_CREATE },
  ] },
  { group: 'Loans', items: [
    { label: 'Customers', to: ROUTES.CUSTOMERS, icon: UserSquare, perm: P.CUSTOMER_VIEW },
    { label: 'Application List', to: ROUTES.APPLICATIONS, icon: FileText, perm: P.APPLICATION_VIEW, end: true },
    { label: 'Pipeline', to: ROUTES.PIPELINE, icon: KanbanSquare, perm: P.APPLICATION_VIEW },
    { label: 'Documents', to: ROUTES.DOCUMENTS, icon: FolderCheck, perm: P.DOCUMENT_VIEW },
    { label: 'Deals', to: ROUTES.DEALS, icon: Handshake, perm: P.DEAL_VIEW },
  ] },
  { group: 'Team', items: [
    { label: 'Employees', to: ROUTES.EMPLOYEES, icon: UserCog, perm: P.EMPLOYEE_VIEW },
    { label: 'Workload', to: ROUTES.WORKLOAD, icon: Gauge, perm: P.TEAM_VIEW },
    { label: 'Targets', to: ROUTES.TARGETS, icon: Target, perm: P.TEAM_VIEW },
    { label: 'Attendance', to: ROUTES.MY_ATTENDANCE, icon: Clock3, perm: P.ATTENDANCE_SELF_VIEW },
    { label: 'Team Attendance', to: ROUTES.TEAM_ATTENDANCE, icon: UsersRound, perm: P.ATTENDANCE_TEAM_VIEW },
  ] },
  { group: 'Insights', items: [
    { label: 'Reports', to: ROUTES.REPORTS, icon: BarChart3, perm: P.REPORT_VIEW },
    { label: 'Notifications', to: ROUTES.NOTIFICATIONS, icon: Bell },
    { label: 'Audit', to: ROUTES.AUDIT, icon: ShieldCheck, perm: P.AUDIT_VIEW },
    { label: 'Settings', to: ROUTES.SETTINGS, icon: Settings, perm: P.SETTINGS_MANAGE },
  ] },
];

const employeeItem = (label, to, icon, perm, description, end = false) => ({
  label, to, icon, perm, description, end,
});

// This list reuses the existing routes and permission checks. It only changes
// the labels, order, and grouping shown to employees.
export const EMPLOYEE_NAV = [
  { items: [
    employeeItem('Home', ROUTES.DASHBOARD, LayoutDashboard, undefined, "See today's summary and reminders.", true),
    employeeItem('Assigned Leads', ROUTES.LEADS, Users, P.LEAD_VIEW, 'View and update leads assigned to you.', true),
    employeeItem('Work Queue', ROUTES.WORK_QUEUE, ListTodo, P.LEAD_VIEW, 'See leads and tasks that need attention.'),
    employeeItem('Calls', ROUTES.CALLS, Phone, P.CALL_CREATE, 'Review and record calls with your leads.'),
    employeeItem('Follow-up Tasks', ROUTES.FOLLOWUPS, CalendarClock, P.FOLLOWUP_CREATE, 'See and update your scheduled follow-ups.'),
    employeeItem('Loan Applications', ROUTES.APPLICATIONS, FileText, P.APPLICATION_VIEW, 'Review loan applications linked to your leads.', true),
  ] },
  { group: 'More', items: [
    employeeItem('Customers', ROUTES.CUSTOMERS, UserSquare, P.CUSTOMER_VIEW, 'View customer details for your leads.'),
    employeeItem('Lead History', ROUTES.LEAD_HISTORY, History, P.LEAD_VIEW, 'Review leads with status changes, calls, follow-ups, and closures.'),
    employeeItem('Loan Progress', ROUTES.PIPELINE, KanbanSquare, P.APPLICATION_VIEW, 'See applications as they move forward.'),
    employeeItem('Attendance', ROUTES.MY_ATTENDANCE, Clock3, P.ATTENDANCE_SELF_VIEW, 'Check your attendance for today.'),
    employeeItem('Notifications', ROUTES.NOTIFICATIONS, Bell, undefined, 'Read updates about your work.'),
  ] },
];
