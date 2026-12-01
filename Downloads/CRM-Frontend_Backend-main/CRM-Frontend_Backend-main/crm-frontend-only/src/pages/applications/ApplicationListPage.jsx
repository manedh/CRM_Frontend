import { useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pagination } from '../../components/common/Pagination';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { applicationApi } from '../../api/applicationApi';
import { queryKeys } from '../../constants/queryKeys';
import { APP_STATUS } from '../../constants/applicationStatuses';
import { ROUTES } from '../../constants/routes';
import { formatCurrency } from '../../utils/formatCurrency';

const relatedId = (label, name, id) => name || (id ? label + ' ID ' + id : '-');

export default function ApplicationListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const status = searchParams.get('status') || undefined;
  const assignedToMe = searchParams.get('assignedToMe') || undefined;
  useEffect(() => setPage(0), [status, assignedToMe]);
  const size = 25;
  const filters = { status, assignedToMe, page, size };
  const query = useQuery({
    queryKey: queryKeys.applications.list(filters),
    queryFn: () => applicationApi.list(filters),
  });
  const pageData = query.data || { content: [], page, size, totalElements: 0, totalPages: 0 };

  return (
    <>
      <PageHeader title="Applications" subtitle="Loan processing pipeline" />
      <div className="card">
        <DataTable
          loading={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          rows={pageData.content}
          onRowClick={(row) => navigate(ROUTES.APPLICATION_DETAIL(row.id))}
          columns={[
            { key: 'applicationNumber', header: 'Application #' },
            { key: 'customer', header: 'Customer', render: (row) => relatedId('Customer', row.customer?.name, row.customerId) },
            { key: 'product', header: 'Product', render: (row) => relatedId('Product', row.product?.name, row.productId) },
            { key: 'lender', header: 'Lender', render: (row) => relatedId('Lender', row.lender?.name, row.lenderId) },
            { key: 'employee', header: 'Employee', render: (row) => relatedId('Employee', row.employee?.name, row.assignedEmployeeId) },
            { key: 'requestedAmount', header: 'Requested', render: (row) => formatCurrency(row.requestedAmount) },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} map={APP_STATUS} /> },
          ]}
        />
        {!query.isError && <Pagination {...pageData} onPage={setPage} />}
      </div>
    </>
  );
}
