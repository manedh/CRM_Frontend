import {useI18n} from '../../i18n/I18nContext';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, X } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { FilterBar } from '../../components/common/FilterBar';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { documentApi } from '../../api/documentApi';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { usePermission } from '../../hooks/usePermission';
import { P } from '../../constants/permissions';
import { formatDateTime } from '../../utils/formatDate';

export default function DocumentQueuePage() {
  const {t}=useI18n();
  const client = useQueryClient();
  const { can } = usePermission();
  const toast = useToast();
  const { params, update, reset, setPage, setSize } = usePagination({ size: 25, verificationStatus: 'UPLOADED' });
  const query = useQuery({ queryKey: ['documents', 'queue', params], queryFn: () => documentApi.queue(params) });
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ['documents'] }), client.invalidateQueries({ queryKey: ['applications'] })]);
  const verify = useMutation({ mutationFn: documentApi.verify, onSuccess: async () => { await refresh(); toast.success('Document marked verified.'); }, onError: (error) => toast.error(error.message) });
  const reject = useMutation({ mutationFn: ({ id, reason }) => documentApi.reject(id, reason), onSuccess: async () => { await refresh(); toast.success('Document marked rejected.'); }, onError: (error) => toast.error(error.message) });
  const page = query.data || { content: [], page: 0, size: params.size, totalElements: 0, totalPages: 0 };

  const rejectDocument = (document) => {
    const reason = window.prompt(t('Reason for rejecting {name}?',{name:document.fileName || document.documentType}),t('Please upload a clearer copy.'));
    if (reason?.trim()) reject.mutate({ id: document.id, reason: reason.trim() });
  };

  return <div className="stack">
    <PageHeader title="Documents" subtitle="Review uploaded documents and verify or reject them." />
    <div className="card">
      <FilterBar
        search
        searchPlaceholder="Application, customer, document type, or filename"
        filters={[{ key: 'verificationStatus', label: 'Status', options: ['UPLOADED', 'VERIFIED', 'REJECTED'].map((value) => ({ value, label: value })) }]}
        values={params}
        onChange={update}
        onReset={reset}
      />
      <DataTable
        loading={query.isFetching}
        error={query.error}
        onRetry={query.refetch}
        rows={page.content}
        empty={<EmptyState title="No documents in this queue" message="Uploaded document metadata will appear here for review." />}
        columns={[
          { key: 'applicationNumber', header: 'Application #' },
          { key: 'customerName', header: 'Customer' },
          { key: 'documentType', header: 'Document type' },
          { key: 'fileName', header: 'File', render: (row) => row.fileName || '—' },
          { key: 'verificationStatus', header: 'Status', render: (row) => <StatusBadge status={row.verificationStatus} /> },
          { key: 'uploadedAt', header: 'Uploaded', render: (row) => formatDateTime(row.uploadedAt) },
          { key: 'actions', header: 'Actions', render: (row) => <div className="row wrap">
            <Button size="sm" variant="secondary" icon={Download} onClick={(event) => { event.stopPropagation(); documentApi.download(row.id).catch((error) => toast.error(error.message)); }}>Preview</Button>
            {can(P.DOCUMENT_VERIFY) && row.verificationStatus === 'UPLOADED' && <>
              <Button size="sm" icon={Check} loading={verify.isPending} onClick={(event) => { event.stopPropagation(); verify.mutate(row.id); }}>Verify</Button>
              <Button size="sm" variant="danger" icon={X} loading={reject.isPending} onClick={(event) => { event.stopPropagation(); rejectDocument(row); }}>Reject</Button>
            </>}
          </div> },
        ]}
      />
      {!query.isError && <Pagination {...page} onPage={setPage} onSize={setSize} />}
    </div>
  </div>;
}
