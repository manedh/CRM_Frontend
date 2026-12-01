import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { masterDataApi } from '../../api/masterDataApi';
import { settingsApi } from '../../api/settingsApi';
import { queryKeys } from '../../constants/queryKeys';
import { useI18n } from '../../i18n/I18nContext';

const types = ['loan-products', 'lenders', 'lead-sources', 'campaigns', 'departments', 'document-types'];
const label = (type) => type.replaceAll('-', ' ').replace(/^\w/, (letter) => letter.toUpperCase());

function Configuration({ section }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [draft, setDraft] = useState({});
  const query = useQuery({ queryKey: ['settings', section], queryFn: section === 'system' ? settingsApi.getSystem : settingsApi.getReminders });
  const mutation = useMutation({ mutationFn: section === 'system' ? settingsApi.updateSystem : settingsApi.updateReminders,
    onSuccess: () => { setDraft({}); qc.invalidateQueries({ queryKey: ['settings', section] }); } });
  const values = { ...query.data, ...draft };
  const fields = section === 'system'
    ? [['companyName', 'Company name', 'text'], ['timezone', 'Timezone', 'text'], ['slaHours', 'Lead response SLA (hours)', 'number']]
    : [['followUpReminderMinutes', 'Follow-up reminder (minutes before due)', 'number']];
  return <form className="card stack" onSubmit={(event) => { event.preventDefault(); mutation.mutate(values); }}>
    <h3>{t(section === 'system' ? 'System settings' : 'Reminders')}</h3>
    {query.isLoading && <p>Loading settings…</p>}
    {query.isError && <p role="alert">{query.error.message}</p>}
    {fields.map(([key, title, type]) => <label className="field" key={key}><span>{t(title)}</span><input className="input" type={type} min={0} max={8760} value={values[key] ?? ''} onChange={(event) => setDraft({ ...draft, [key]: type === 'number' && event.target.value !== '' ? Number(event.target.value) : event.target.value })} /></label>)}
    <Button type="submit" loading={mutation.isPending} disabled={query.isLoading || query.isError}>Save settings</Button>
    {mutation.isError && <p role="alert">{mutation.error.message}</p>}
    {mutation.isSuccess && <p role="status">{t('Settings saved.')}</p>}
  </form>;
}

export default function SettingsPage() {
  const { t } = useI18n();
  const [type, setType] = useState(types[0]);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({ code: '', name: '', active: true });
  const qc = useQueryClient();
  const master = types.includes(type);
  const query = useQuery({ queryKey: [...queryKeys.master.type(type), 'management'], queryFn: () => masterDataApi.listAll(type), enabled: master });
  const save = useMutation({
    mutationFn: () => editing?.id ? masterDataApi.update(type, editing.id, draft) : masterDataApi.create(type, draft),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['master'] }); await qc.invalidateQueries({ queryKey: queryKeys.master.type(type) }); setEditing(null); },
  });
  const open = (row = {}) => { save.reset(); setDraft({ code: row.code || '', name: row.name || '', active: row.active !== false }); setEditing(row); };
  return <>
    <PageHeader title="Settings" subtitle="Manage the business data used by your CRM" />
    <div className="settings-layout">
      <div className="card side-menu">{[...types, 'system', 'reminders'].map((item) => <button key={item} className={type === item ? 'active' : ''} onClick={() => { setType(item); setEditing(null); }}>{t(label(item))}</button>)}</div>
      {master ? <div className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}><h3>{t(label(type))}</h3><Button onClick={() => open()}>{t('Add '+label(type).toLowerCase())}</Button></div>
        <DataTable loading={query.isLoading} error={query.error} onRetry={query.refetch} rows={query.data || []} columns={[
          { key: 'code', header: 'Code' }, { key: 'name', header: 'Name' },
          { key: 'active', header: 'Active', render: (row) => row.active ? 'Yes' : 'No' },
          { key: 'actions', header: '', render: (row) => <Button variant="secondary" size="sm" onClick={() => open(row)}>Edit</Button> },
        ]} />
        {!query.isLoading && !query.data?.length && !query.isError && <p className="muted">No records yet. Add your real {label(type).toLowerCase()} to get started.</p>}
      </div> : <Configuration key={type} section={type} />}
    </div>
    <Modal open={editing !== null} onClose={() => !save.isPending && setEditing(null)} title={`${editing?.id ? 'Edit' : 'Add'} ${label(type).toLowerCase()}`}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <label className="field"><span>{t('Code')}</span><input className="input" required maxLength={50} value={draft.code} onChange={(event) => setDraft({ ...draft, code: event.target.value })} /></label>
        <label className="field"><span>{t('Name')}</span><input className="input" required maxLength={150} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
        <label className="row"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} /> {t('Active')}</label>
        {save.isError && <p role="alert">{save.error.message}</p>}
        <Button type="submit" loading={save.isPending}>Save</Button>
      </form>
    </Modal>
  </>;
}
