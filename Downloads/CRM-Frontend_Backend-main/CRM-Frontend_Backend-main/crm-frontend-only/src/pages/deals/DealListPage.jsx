import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { FilterBar } from '../../components/common/FilterBar';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState } from '../../components/common/EmptyState';
import { dealApi } from '../../api/dealApi';
import { usePagination } from '../../hooks/usePagination';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { ROUTES } from '../../constants/routes';

export default function DealListPage() {
  const navigate = useNavigate();
  const { params, update, reset, setPage, setSize } = usePagination({ size: 25 });
  const query = useQuery({ queryKey: ['deals', params], queryFn: () => dealApi.list(params) });
  const page = query.data || { content: [], page: 0, size: params.size, totalElements: 0, totalPages: 0 };

  return <div className="stack">
    <PageHeader title="Deals & Conversions" subtitle={`${page.totalElements} finalized disbursements`} />
    <div className="card">
      <FilterBar search searchPlaceholder="Deal, customer, application, or lender" values={params} onChange={update} onReset={reset} />
      <DataTable
        loading={query.isFetching}
        error={query.error}
        onRetry={query.refetch}
        rows={page.content}
        onRowClick={(deal) => navigate(ROUTES.DEAL_DETAIL(deal.id))}
        empty={<EmptyState title="No deals found" message="Disbursed applications appear here." />}
        columns={[
          { key: 'dealNumber', header: 'Deal #' },
          { key: 'customer', header: 'Customer', render: (row) => row.customer?.name || '—' },
          { key: 'application', header: 'Application', render: (row) => row.application?.applicationNumber || '—' },
          { key: 'lender', header: 'Lender', render: (row) => row.lender?.name || '—' },
          { key: 'employee', header: 'Owner', render: (row) => row.employee?.name || '—' },
          { key: 'disbursedAmount', header: 'Disbursed', render: (row) => formatCurrency(row.disbursedAmount) },
          { key: 'finalizedAt', header: 'Finalized', render: (row) => formatDate(row.finalizedAt) },
        ]}
      />
      {!query.isError && <Pagination {...page} onPage={setPage} onSize={setSize} />}
    </div>
  </div>;
}
