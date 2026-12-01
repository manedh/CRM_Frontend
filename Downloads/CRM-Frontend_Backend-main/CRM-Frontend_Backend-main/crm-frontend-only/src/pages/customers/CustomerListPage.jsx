import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Pagination } from '../../components/common/Pagination';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { FilterBar } from '../../components/common/FilterBar';
import { EmptyState } from '../../components/common/EmptyState';
import { customerApi } from '../../api/customerApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';
import { formatPhone } from '../../utils/formatPhone';
import { formatDate } from '../../utils/formatDate';
import { usePagination } from '../../hooks/usePagination';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { useState } from 'react';

export default function CustomerListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const canArchive = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';
  const { params, update, setPage, setSize, reset } = usePagination({ size: 25 });
  const filters = { search: params.search || '', page: params.page || 0, size: params.size || 25 };
  const query = useQuery({
    queryKey: queryKeys.customers.list(filters),
    queryFn: () => customerApi.list(filters),
  });
  const pageData = query.data || { content: [], page: filters.page, size: filters.size, totalElements: 0, totalPages: 0 };
  const archive = useMutation({
    mutationFn: customerApi.archiveExisting,
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.customers.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
      setArchiveOpen(false);
      toast.success(`${result.archivedCount || 0} existing customers archived`);
    },
    onError: (error) => toast.error(error.message || 'Customers could not be archived.'),
  });

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={`${pageData.totalElements} loan-qualified customers in your authorized scope`}
        actions={canArchive && <Button variant="secondary" icon={Archive} onClick={() => setArchiveOpen(true)}>Archive existing customers</Button>}
      />
      <div className="card">
        <FilterBar
          search
          searchPlaceholder="Customer #, lead #, name, phone, or email"
          values={filters}
          onChange={update}
          onReset={reset}
        />
        <DataTable
          loading={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          rows={pageData.content}
          empty={<EmptyState title="No qualifying customers" message="Customers appear here after a loan is officially approved." />}
          onRowClick={(row) => navigate(ROUTES.CUSTOMER_DETAIL(row.id))}
          columns={[
            { key: 'customerNumber', header: 'Customer #' },
            { key: 'name', header: 'Name' },
            { key: 'phone', header: 'Phone', render: (row) => row.phone ? formatPhone(row.phone) : '-' },
            { key: 'alternatePhone', header: 'Alternate phone', render: (row) => row.alternatePhone ? formatPhone(row.alternatePhone) : '-' },
            { key: 'email', header: 'Email' },
            { key: 'createdAt', header: 'Created', render: (row) => formatDate(row.createdAt) },
          ]}
        />
        {!query.isError && <Pagination {...pageData} onPage={setPage} onSize={setSize} />}
      </div>
      {canArchive && <ConfirmDialog
        open={archiveOpen}
        title="Archive all existing customers?"
        message="This removes currently existing customers from the Customer Module while retaining their records, leads, applications, documents, and history. Customers created after this action are not included."
        confirmLabel="Archive existing customers"
        danger
        loading={archive.isPending}
        onClose={() => !archive.isPending && setArchiveOpen(false)}
        onConfirm={() => archive.mutate()}
      />}
    </>
  );
}
