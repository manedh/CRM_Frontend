import { useState } from 'react';
import { ChangePasswordForm } from '../../components/auth/ChangePasswordForm';
import { useQuery } from '@tanstack/react-query';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { useI18n } from '../../i18n/I18nContext';
import { Link } from 'react-router-dom';
import { LogIn, Clock3, Activity, LogOut } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, KeyValue } from '../../components/common/Tabs';
import { MetricCard } from '../../components/common/MetricCard';
import { Button } from '../../components/common/Button';
import { QueryBoundary } from '../../components/common/QueryBoundary';
import { Badge } from '../../components/badges/StatusBadge';
import { attendanceApi } from '../../api/attendanceApi';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { queryKeys } from '../../constants/queryKeys';
import { ROLE_LABELS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { P } from '../../constants/permissions';
import { formatDate, formatTime, formatDurationMinutes } from '../../utils/formatDate';
import { formatPhone } from '../../utils/formatPhone';

const initials = (n = '') => n.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const PRESENCE_TONE = { ONLINE: 'success', IDLE: 'warning', OFFLINE: 'neutral' };

// Permission codes grouped by what they let the person do, for a readable "what can I do here" list.
const GROUPS = [
  ['Leads', ['LEAD_VIEW', 'LEAD_CREATE', 'LEAD_EDIT', 'LEAD_ASSIGN', 'LEAD_REASSIGN', 'LEAD_EXPORT', 'DUPLICATE_MERGE']],
  ['Calls and follow-ups', ['CALL_CREATE', 'CALL_EDIT', 'FOLLOWUP_CREATE', 'FOLLOWUP_COMPLETE']],
  ['Loans', ['CUSTOMER_VIEW', 'APPLICATION_VIEW', 'APPLICATION_EDIT', 'APPLICATION_STATUS_CHANGE', 'DOCUMENT_VIEW', 'DOCUMENT_UPLOAD', 'DOCUMENT_VERIFY', 'DEAL_VIEW', 'DEAL_CREATE']],
  ['Team and reports', ['TEAM_VIEW', 'EMPLOYEE_VIEW', 'EMPLOYEE_MANAGE', 'ATTENDANCE_SELF_VIEW', 'ATTENDANCE_TEAM_VIEW', 'REPORT_VIEW', 'REPORT_EXPORT']],
  ['Administration', ['AUDIT_VIEW', 'SETTINGS_MANAGE', 'IMPORT_RUN']],
];
const label = (code) => code.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function ProfilePage() {
  const { user, logout, updateProfile } = useAuth();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState({ fullName: '', email: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const startEditing = () => {
    setDetails({ fullName: user.name || '', email: user.email || '', phone: user.phone || '' });
    setError(''); setSaved(false); setEditing(true);
  };
  const save = async (event) => {
    event.preventDefault();
    if (!details.fullName.trim()) { setError('Full name is required.'); return; }
    setSaving(true); setError(''); setSaved(false);
    try {
      await updateProfile(Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value.trim()])));
      setEditing(false); setSaved(true);
    } catch (failure) {
      setError(failure.message || 'Could not save profile.');
    } finally { setSaving(false); }
  };
  const { permissions, can } = usePermission();
  const q = useQuery({
    queryKey: queryKeys.attendance.my({ days: 1 }),
    queryFn: () => attendanceApi.my({ days: 1 }),
    enabled: can(P.ATTENDANCE_SELF_VIEW),
  });
  if (!user) return null;
  const granted = new Set(permissions);

  return (
    <div className="stack">
      <PageHeader title="Profile" subtitle="Your account, access and today's CRM activity" actions={<Button variant="secondary" icon={LogOut} onClick={logout}>Logout</Button>} />

      <Card title="Personal details" actions={!editing && <Button variant="secondary" onClick={startEditing}>Edit profile</Button>}>
        {saved && <p role="status">{t('Profile saved.')}</p>}
        {editing && <form onSubmit={save} className="stack" style={{ marginBottom: 20 }}>
          <div className="form-grid">
            <FormField label="Full name" required><Input name="fullName" autoComplete="name" value={details.fullName} required maxLength={150} disabled={saving} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} /></FormField>
            <FormField label="Email" required><Input name="email" type="email" autoComplete="email" value={details.email} required maxLength={255} disabled={saving} onChange={(e) => setDetails({ ...details, email: e.target.value })} /></FormField>
            <FormField label="Phone"><Input name="phone" type="tel" autoComplete="tel" value={details.phone} pattern={'[+\\(\\)0-9 .\\-]{7,20}'} maxLength={20} disabled={saving} onChange={(e) => setDetails({ ...details, phone: e.target.value })} /></FormField>
          </div>
          {error && <div className="field-error" role="alert">{t(error)}</div>}
          <div className="row"><Button type="submit" loading={saving}>Save changes</Button><Button variant="secondary" disabled={saving} onClick={() => { setEditing(false); setError(''); }}>Cancel</Button></div>
          <p className="muted">{t('Your admin manages your employee code, department, team, manager and joining date.')}</p>
        </form>}
        <div className="row" style={{ gap: 16, marginBottom: 20 }}>
          <span className="avatar" style={{ width: 56, height: 56, fontSize: 20 }}>{initials(user.name)}</span>
          <div>
            <div style={{ fontSize: 18, fontWeight: 600 }}>{user.name}</div>
            <div className="row wrap" style={{ marginTop: 4 }}>
              <Badge tone="info">{ROLE_LABELS[user.role] || user.role}</Badge>
              <span className="muted">{user.email}</span>
            </div>
          </div>
        </div>
        <KeyValue items={[
          ['Employee code', user.code],
          ['Department', user.department],
          ['Team', user.team],
          ['Reports to', user.manager?.name],
          ['Phone', user.phone ? formatPhone(user.phone) : null],
          ['Joined', user.joinedAt ? formatDate(user.joinedAt) : null],
        ]} />
      </Card>

      {can(P.ATTENDANCE_SELF_VIEW) && (
        <Card title="Today" actions={<Link to={ROUTES.MY_ATTENDANCE} className="btn btn-secondary btn-sm">Full attendance</Link>}>
          <QueryBoundary query={q}>
            {(d) => (
              <div className="stack">
                <div className="kpi-grid">
                  <MetricCard label="First login" value={formatTime(d.today.firstLogin)} format={(v) => v} icon={LogIn} />
                  <MetricCard label="Active time" value={formatDurationMinutes(d.today.totalActiveMinutes)} format={(v) => v} icon={Clock3} />
                  <MetricCard label="Sessions" value={d.today.sessionCount} icon={Activity} />
                </div>
                <div className="row">
                  <span className="muted">Presence now:</span>
                  <Badge tone={PRESENCE_TONE[d.today.status] || 'neutral'} dot>{d.today.status}</Badge>
                </div>
              </div>
            )}
          </QueryBoundary>
        </Card>
      )}

      <Card title="Change password"><ChangePasswordForm /></Card>
      <Card title="What you can do in this CRM">
        <div className="stack">
          {GROUPS.map(([title, codes]) => (
            <div key={title}>
              <div className="field-label" style={{ marginBottom: 6 }}>{title}</div>
              <div className="row wrap">
                {codes.map((c) => (
                  <Badge key={c} tone={granted.has(c) ? 'success' : 'muted'}>{label(c)}</Badge>
                ))}
              </div>
            </div>
          ))}
          <div className="cell-sub">Green means you have access. Grey means you do not. Ask your admin if you need more access.</div>
        </div>
      </Card>
    </div>
  );
}
