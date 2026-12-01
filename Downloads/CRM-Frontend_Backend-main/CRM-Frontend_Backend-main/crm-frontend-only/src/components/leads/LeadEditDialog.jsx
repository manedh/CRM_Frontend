import {useI18n} from '../../i18n/I18nContext';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leadApi } from '../../api/leadApi';
import { queryKeys } from '../../constants/queryKeys';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { LEAD_STATUS } from '../../constants/leadStatuses';
import { buildLeadEditStatusChange, getLeadEditStatusOptions } from '../../utils/leadEditStatus';
import { toLocalDateTimeString } from '../../utils/formatDate';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const inputClass = 'input';
const localDateTime = (value) => toLocalDateTimeString(value)?.slice(0, 16) || '';
const fieldKey = (label) => label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^\d+|^_+|_+$/g, '').slice(0, 80);
const statusKey = (value) => String(value || '').trim().toUpperCase();

export function LeadEditDialog({ lead, open, onClose }) {
  const {t}=useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
  const [form, setForm] = useState({});
  const [custom, setCustom] = useState({});
  const [newField, setNewField] = useState({ label: '', fieldType: 'TEXT' });
  const [showNewField, setShowNewField] = useState(false);
  const meta = useQuery({ queryKey: ['lead-edit-meta'], queryFn: leadApi.formMeta, enabled: open });
  const definitions = useQuery({ queryKey: ['lead-custom-field-definitions'], queryFn: leadApi.customFieldDefinitions, enabled: open });
  const values = useQuery({ queryKey: ['lead-custom-field-values', lead?.id], queryFn: () => leadApi.customFieldValues(lead.id), enabled: open && Boolean(lead?.id) });

  useEffect(() => {
    if (!open || !lead) return;
    setForm({
      customerName: lead.customerName || '', phone: lead.phone || '', alternatePhone: lead.alternatePhone || '',
      address: lead.address || '', email: lead.email || '', company: lead.company || '', city: lead.city || '', dobIfRequired: lead.dobIfRequired || '',
      sourceId: lead.sourceId == null ? '' : String(lead.sourceId), campaignId: lead.campaignId == null ? '' : String(lead.campaignId),
      loanProductId: (lead.loanProductId ?? lead.productId) == null ? '' : String(lead.loanProductId ?? lead.productId), departmentId: lead.departmentId == null ? '' : String(lead.departmentId),
      priority: lead.priority || '', requestedAmount: lead.requestedAmount ?? '', tenureMonths: lead.tenureMonths ?? '',
      employmentType: lead.employmentType || '', monthlyIncome: lead.monthlyIncome ?? '', nextActionAt: localDateTime(lead.nextActionAt), notes: lead.notes || '',
      status: statusKey(lead.status), statusReason: '', statusReviewAt: '',
    });
  }, [open, lead]);

  useEffect(() => { if (values.data) setCustom(values.data); }, [values.data]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form };
      const selectedStatus = statusKey(payload.status);
      delete payload.status;
      delete payload.statusReason;
      delete payload.statusReviewAt;
      payload.customerId = lead.customerId == null ? null : Number(lead.customerId);
      for (const key of ['sourceId', 'campaignId', 'loanProductId', 'departmentId']) payload[key] = payload[key] ? Number(payload[key]) : null;
      for (const key of ['requestedAmount', 'monthlyIncome']) payload[key] = payload[key] === '' ? null : Number(payload[key]);
      payload.tenureMonths = payload.tenureMonths === '' ? null : Number(payload.tenureMonths);
      payload.nextActionAt = payload.nextActionAt || null;
      payload.dobIfRequired = payload.dobIfRequired || null;
      const statusChange = buildLeadEditStatusChange({
        currentStatus: lead.status,
        selectedStatus,
        allowedTransitions: lead.allowedTransitions || [],
        reason: form.statusReason,
        reviewAt: form.statusReviewAt,
      });
      const updated = await leadApi.update(lead.id, payload);
      const typedCustom = Object.fromEntries((definitions.data || []).map((definition) => {
        const value = custom[definition.fieldKey];
        return [definition.fieldKey, value === '' || value == null ? null
          : definition.fieldType === 'BOOLEAN' ? value === true || value === 'true'
          : definition.fieldType === 'NUMBER' ? Number(value) : value];
      }));
      await leadApi.saveCustomFieldValues(lead.id, typedCustom);
      if (statusChange) await leadApi.changeStatus(lead.id, statusChange);
      return updated;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.leads.detail(lead.id) }),
        qc.invalidateQueries({ queryKey: queryKeys.leads.all }),
        qc.invalidateQueries({ queryKey: queryKeys.leads.statusHistory(lead.id) }),
        qc.invalidateQueries({ queryKey: queryKeys.leads.timeline(lead.id) }),
        qc.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
        qc.invalidateQueries({ queryKey: ['lead-custom-field-values', lead.id] }),
      ]);
      toast.success('Lead updated successfully.');
      onClose();
    },
    onError: (error) => toast.error(error.message || 'Could not update this lead.'),
  });

  const addField = useMutation({
    mutationFn: () => {
      const key = fieldKey(newField.label);
      if (key.length < 2) throw new Error('Enter a field label with at least two letters or numbers.');
      return leadApi.createCustomFieldDefinition({ fieldKey: key, label: newField.label.trim(), fieldType: newField.fieldType });
    },
    onSuccess: async (definition) => {
      setCustom((current) => ({ ...current, [definition.fieldKey]: '' }));
      setNewField({ label: '', fieldType: 'TEXT' }); setShowNewField(false);
      await qc.invalidateQueries({ queryKey: ['lead-custom-field-definitions'] });
    },
    onError: (error) => toast.error(error.message || 'Could not add the custom field.'),
  });

  const lists = meta.data || {};
  const selectFields = useMemo(() => ({
    sourceId: lists.sources || [], campaignId: lists.campaigns || [], loanProductId: lists.loanProducts || [],
  }), [lists]);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const field = (label, key, type = 'text') => <label className="field" key={key}><span className="field-label">{t(label)}</span><input className={inputClass} type={type} value={form[key] ?? ''} onChange={(event) => set(key, event.target.value)} /></label>;
  const select = (label, key, options) => <label className="field" key={key}><span className="field-label">{t(label)}</span><select className="select" value={form[key] ?? ''} onChange={(event) => set(key, event.target.value)}><option value="">{t('Keep current / none')}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name || option.label || option.code}</option>)}</select></label>;
  const statusTransitions = lead?.allowedTransitions || [];
  const selectedTransition = statusTransitions.find((item) => statusKey(item.status) === statusKey(form.status));
  const statusOptions = getLeadEditStatusOptions(lead?.status, statusTransitions);

  return <Modal open={open} onClose={onClose} title={`Edit lead ${lead?.leadNumber || ''}`} size="lg" footer={<><Button variant="secondary" disabled={save.isPending} onClick={onClose}>Cancel</Button><Button loading={save.isPending} disabled={save.isPending || meta.isLoading || values.isLoading} onClick={() => save.mutate()}>Save changes</Button></>}>
    <div className="stack">
      {(meta.isError || definitions.isError || values.isError) && <div className="alert alert-danger">{meta.error?.message || definitions.error?.message || values.error?.message || 'Could not load edit data.'}</div>}
      <div className="lead-edit-grid">
        {field('Customer name', 'customerName')}{field('Phone', 'phone', 'tel')}{field('Alternate phone', 'alternatePhone', 'tel')}{field('Email', 'email', 'email')}
        {field('Address', 'address')}{field('Company', 'company')}{field('City / location', 'city')}{field('Date of birth', 'dobIfRequired', 'date')}
        {select('Lead source', 'sourceId', selectFields.sourceId)}{select('Campaign', 'campaignId', selectFields.campaignId)}{select('Loan product', 'loanProductId', selectFields.loanProductId)}
        {field('Department ID', 'departmentId', 'number')}
        <label className="field"><span className="field-label">{t('Status')}</span><select className="select" aria-label="Lead status" value={form.status || ''} disabled={!statusTransitions.length || save.isPending} onChange={(event) => set('status', event.target.value)}>{statusOptions.map((status) => <option key={status} value={status}>{t(LEAD_STATUS[status]?.label || status)}</option>)}</select>{!statusTransitions.length && <small className="muted">No status changes are currently allowed.</small>}</label>
        {selectedTransition?.requiresReason && <label className="field"><span className="field-label">Status change reason <span aria-hidden="true">*</span></span><textarea className="input" rows="2" maxLength="500" required value={form.statusReason || ''} onChange={(event) => set('statusReason', event.target.value)} aria-label="Status change reason" /></label>}
        {selectedTransition?.requiresReviewDate && <label className="field"><span className="field-label">Review date <span aria-hidden="true">*</span></span><input className="input" type="datetime-local" required value={form.statusReviewAt || ''} onChange={(event) => set('statusReviewAt', event.target.value)} aria-label="Status review date" /> </label>}
        <label className="field"><span className="field-label">{t('Priority')}</span><select className="select" value={form.priority || ''} onChange={(event) => set('priority', event.target.value)}>{['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((value) => <option key={value}>{t(value)}</option>)}</select></label>
        {field('Requested amount', 'requestedAmount', 'number')}{field('Tenure (months)', 'tenureMonths', 'number')}{field('Employment type', 'employmentType')}{field('Monthly income', 'monthlyIncome', 'number')}{field('Next follow-up', 'nextActionAt', 'datetime-local')}
        <label className="field lead-edit-notes"><span className="field-label">{t('Notes')}</span><textarea className="input" rows="3" value={form.notes || ''} onChange={(event) => set('notes', event.target.value)} /></label>
      </div>
      <section className="stack">
        <div className="row between"><strong>{t('Custom fields')}</strong>{isAdmin && <Button variant="secondary" disabled={addField.isPending} onClick={() => setShowNewField((value) => !value)}>Add field</Button>}</div>
        {definitions.isLoading ? <div className="state">Loading custom fields…</div> : (definitions.data || []).map((definition) => <label className="field" key={definition.id}><span className="field-label">{definition.label} <small className="muted">{definition.fieldType.toLowerCase()}</small></span>{definition.fieldType === 'BOOLEAN' ? <select className="select" value={custom[definition.fieldKey] == null ? '' : String(custom[definition.fieldKey])} onChange={(event) => setCustom((current) => ({ ...current, [definition.fieldKey]: event.target.value }))}><option value="">{t('Empty')}</option><option value="true">{t('Yes')}</option><option value="false">{t('No')}</option></select> : <input className={inputClass} type={{ NUMBER: 'number', DATE: 'date' }[definition.fieldType] || 'text'} value={custom[definition.fieldKey] ?? ''} onChange={(event) => setCustom((current) => ({ ...current, [definition.fieldKey]: event.target.value }))} />}</label>)}
        {showNewField && <div className="row wrap"><input className="input" aria-label="Custom field label" placeholder="Field label" value={newField.label} onChange={(event) => setNewField((current) => ({ ...current, label: event.target.value }))} /><select className="select" aria-label="Custom field type" value={newField.fieldType} onChange={(event) => setNewField((current) => ({ ...current, fieldType: event.target.value }))}>{['TEXT', 'NUMBER', 'DATE', 'BOOLEAN'].map((type) => <option key={type}>{type}</option>)}</select><Button loading={addField.isPending} onClick={() => addField.mutate()}>Save field</Button></div>}
      </section>
    </div>
  </Modal>;
}
