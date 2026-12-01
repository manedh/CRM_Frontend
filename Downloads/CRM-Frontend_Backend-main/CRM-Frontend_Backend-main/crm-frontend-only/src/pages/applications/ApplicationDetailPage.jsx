import {useI18n} from '../../i18n/I18nContext';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, KeyValue } from '../../components/common/Tabs';
import { StatusStepper } from '../../components/common/StatusStepper';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { PermissionGuard } from '../../components/common/PermissionGuard';
import { applicationApi } from '../../api/applicationApi';
import { documentApi } from '../../api/documentApi';
import { queryKeys } from '../../constants/queryKeys';
import { APP_PIPELINE, APP_STATUS, DOC_STATUS } from '../../constants/applicationStatuses';
import { P } from '../../constants/permissions';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateTime } from '../../utils/formatDate';
import { ApplicationStatusEditor } from '../../components/common/ApplicationStatusEditor';

function DocumentUpload({ applicationId }) {
  const {t}=useI18n();
  const queryClient = useQueryClient();
  const [documentTypeId, setDocumentTypeId] = useState('');
  const [file, setFile] = useState(null);
  const types = useQuery({
    queryKey: ['documents', 'types'],
    queryFn: documentApi.types,
  });
  const upload = useMutation({
    mutationFn: () => documentApi.upload(applicationId, documentTypeId, file),
    onSuccess: () => queryClient.invalidateQueries({
      queryKey: queryKeys.applications.documents(applicationId),
    }),
  });

  const submit = () => {
    if (!documentTypeId || !file) return;
    upload.mutate();
  };

  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      {types.isError && <ErrorState error={types.error} onRetry={types.refetch} />}
      <div className="row wrap" style={{ alignItems: 'end' }}>
        <label className="field" style={{ minWidth: 220, flex: 1 }}>
          <span>{t('Document type')}</span>
          <select aria-label={t('Document type')} className="input" value={documentTypeId} onChange={(event) => setDocumentTypeId(event.target.value)} disabled={types.isLoading || types.isError}>
            <option value="">{t('Select document type')}</option>
            {(types.data || []).map((type) => (
              <option key={type.id} value={type.id}>{type.name}</option>
            ))}
          </select>
        </label>
        <label className="field" style={{ minWidth: 220, flex: 1 }}>
          <span>{t('File')}</span>
          <input className="input" type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} />
        </label>
        <Button
          variant="primary"
          onClick={submit}
          disabled={!documentTypeId || !file || upload.isPending || types.isLoading || types.isError}
        >
          {upload.isPending ? 'Uploading...' : 'Upload document'}
        </Button>
      </div>
      <div className="cell-sub">The server checks whether this document type, file format, and size are allowed for the application product.</div>
      {upload.isError && <div className="state error" role="alert">{upload.error.message}</div>}
      {upload.isSuccess && <div className="cell-sub" role="status">{t('Document uploaded.')}</div>}
    </div>
  );
}

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: queryKeys.applications.detail(id),
    queryFn: () => applicationApi.get(id),
  });
  const documents = useQuery({
    queryKey: queryKeys.applications.documents(id),
    queryFn: () => documentApi.listForApplication(id),
  });
  const application = query.data;

  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (!application) return <div className="state">Loading application...</div>;

  const terminal = ['REJECTED', 'CANCELLED'].includes(application.status)
    ? application.status
    : null;

  return (
    <div className="stack">
      <PageHeader title={application.applicationNumber || 'Application'}>
        <div style={{ marginTop: 8 }}>
          <StatusBadge status={application.status} map={APP_STATUS} />
        </div>
      </PageHeader>
      <Card title="Application Status">
        <StatusStepper steps={APP_PIPELINE} labels={APP_STATUS} current={application.status} terminal={terminal} />
        <PermissionGuard perm={P.APPLICATION_STATUS_CHANGE}><ApplicationStatusEditor application={application} /></PermissionGuard>
      </Card>
      <Card title="Loan Details">
        <KeyValue items={[
          ['Customer ID', application.customerId ? String(application.customerId) : null],
          ['Lead ID', application.leadId ? String(application.leadId) : null],
          ['Product ID', application.productId ? String(application.productId) : null],
          ['Lender ID', application.lenderId ? String(application.lenderId) : null],
          ['Assigned Employee ID', application.assignedEmployeeId ? String(application.assignedEmployeeId) : null],
          ['Requested Amount', formatCurrency(application.requestedAmount)],
          ['Approved Amount', formatCurrency(application.approvedAmount)],
          ['Submitted', application.submittedAt ? formatDateTime(application.submittedAt) : null],
          ['Closed', application.closedAt ? formatDateTime(application.closedAt) : null],
          ['Rejection Reason', application.rejectionReason],
          ['Cancellation Reason', application.cancellationReason],
        ]} />
      </Card>
      <Card title="Document Checklist">
        <PermissionGuard perm={P.DOCUMENT_UPLOAD}>
          <DocumentUpload applicationId={id} />
        </PermissionGuard>
        <DataTable
          loading={documents.isLoading}
          error={documents.error}
          onRetry={documents.refetch}
          rows={documents.data || []}
          columns={[
            { key: 'documentType', header: 'Document' },
            { key: 'fileName', header: 'File' },
            { key: 'verificationStatus', header: 'Status', render: (row) => <StatusBadge status={row.verificationStatus} map={DOC_STATUS} /> },
            { key: 'uploadedAt', header: 'Uploaded', render: (row) => formatDateTime(row.uploadedAt) },
          ]}
        />
      </Card>
    </div>
  );
}
