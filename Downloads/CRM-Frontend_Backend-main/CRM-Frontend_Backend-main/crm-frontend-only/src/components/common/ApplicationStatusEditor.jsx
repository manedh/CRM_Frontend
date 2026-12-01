import {useI18n} from '../../i18n/I18nContext';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applicationApi } from '../../api/applicationApi';
import { APP_STATUS } from '../../constants/applicationStatuses';
import { Button } from './Button';

export function ApplicationStatusEditor({ application }) {
  const {t}=useI18n();
  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState(application.requestedAmount || '');
  const qc = useQueryClient();
  const transitions = application.allowedTransitions || [];
  const needsReason = transitions.find((item) => item.status === status)?.requiresReason;
  const save = useMutation({ mutationFn: () => applicationApi.changeStatus(application.id, {
    status, ...(needsReason ? { reason } : {}), ...(status === 'APPROVED' ? { approvedAmount: Number(amount) } : {}),
  }), onSuccess: async () => {
    setStatus(''); setReason('');
    await Promise.all(['applications', 'leads', 'customers', 'deals', 'dashboard', 'employees', 'notifications'].map((key) => qc.invalidateQueries({ queryKey: [key] })));
  } });
  if (!transitions.length) return null;
  return <form className="stack" style={{ marginTop: 16 }} onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
    <label className="field"><span>{t('Move application to')}</span><select aria-label={t('Move application to')} className="input" required value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{t('Select next stage')}</option>{transitions.map((item) => <option key={item.status} value={item.status}>{t(APP_STATUS[item.status]?.label || item.status)}</option>)}</select></label>
    {needsReason && <label className="field"><span>{t('Reason')}</span><input className="input" required maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
    {status === 'APPROVED' && <label className="field"><span>{t('Approved amount')}</span><input className="input" type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>}
    <Button type="submit" loading={save.isPending} disabled={!status}>Update status</Button>
    {save.isError && <p role="alert" className="text-danger">{save.error.message}</p>}
    {save.isSuccess && <p role="status">{t('Application updated.')}</p>}
  </form>;
}
