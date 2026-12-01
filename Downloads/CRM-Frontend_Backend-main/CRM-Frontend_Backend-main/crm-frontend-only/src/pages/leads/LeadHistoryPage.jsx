import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '../../components/common/DataTable';
import { EmptyState } from '../../components/common/EmptyState';
import { FilterBar } from '../../components/common/FilterBar';
import { PageHeader } from '../../components/common/PageHeader';
import { Pagination } from '../../components/common/Pagination';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { employeeApi } from '../../api/employeeApi';
import { leadApi } from '../../api/leadApi';
import { queryKeys } from '../../constants/queryKeys';
import { LEAD_STATUS_OPTIONS } from '../../constants/leadStatuses';
import { P } from '../../constants/permissions';
import { ROUTES } from '../../constants/routes';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import { formatDateTime } from '../../utils/formatDate';

const statusOptions = LEAD_STATUS_OPTIONS;

export default function LeadHistoryPage() {
  const navigate = useNavigate();
  const { can } = usePermission();
  const { params, update, setPage, setSize, reset } = usePagination({ size: 25 });
  const filters = {
    search: params.search || '',
    status: params.status || '',
    closedFrom: params.closedFrom || '',
    closedTo: params.closedTo || '',
    sortBy: params.sortBy || 'activityAt',
    sortDirection: params.sortDirection || 'desc',
    ...(can(P.EMPLOYEE_VIEW) ? { closedByEmployeeId: params.closedByEmployeeId || '' } : {}),
    ...(can(P.EMPLOYEE_VIEW) ? { ownerId: params.ownerId || '' } : {}),
    page: params.page,
    size: params.size,
  };
  const employees = useQuery({
    queryKey: queryKeys.employees.options,
    queryFn: employeeApi.options,
    enabled: can(P.EMPLOYEE_VIEW),
  });
  const query = useQuery({
    queryKey: queryKeys.leads.closedHistory(filters),
    queryFn: () => leadApi.closedHistory(filters),
    // Always refresh a selected history filter instead of trusting a recent
    // cached page, which may no longer contain every lead matching its status.
    staleTime: 0,
  });
  const page = query.isFetching
    ? { content: [], page: params.page, size: params.size, totalElements: 0, totalPages: 0 }
    : query.data || { content: [], page: params.page, size: params.size, totalElements: 0, totalPages: 0 };
  const employeeOptions = (employees.data || []).map((employee) => ({ value: String(employee.id), label: employee.name }));
  const filtersList = [
    { key: 'status', label: 'All statuses', options: statusOptions },
    { key: 'closedFrom', label: 'Updated or closed from', type: 'date' },
    { key: 'closedTo', label: 'Updated or closed to', type: 'date' },
    { key: 'sortBy', label: 'Sort by', options: [
      { value: 'activityAt', label: 'Latest activity' },
      { value: 'leadId', label: 'Lead ID' },
      { value: 'status', label: 'Status' },
    ] },
    { key: 'sortDirection', label: 'Direction', options: [
      { value: 'desc', label: 'Descending' },
      { value: 'asc', label: 'Ascending' },
    ] },
    ...(can(P.EMPLOYEE_VIEW) ? [{ key: 'closedByEmployeeId', label: 'Status changed by', options: employeeOptions }] : []),
    ...(can(P.EMPLOYEE_VIEW) ? [{ key: 'ownerId', label: 'Current owner', options: employeeOptions }] : []),
  ];
  const columns = [
    { key: 'leadNumber', header: 'Lead ID' },
    { key: 'customerName', header: 'Customer' },
    { key: 'status', header: 'Status', render: (lead) => <StatusBadge status={lead.status} /> },
    { key: 'ownerName', header: 'Current owner', render: (lead) => lead.ownerName || '—' },
    { key: 'statusUpdatedByName', header: 'Status changed by', render: (lead) => lead.statusUpdatedByName || lead.closedByName || '—' },
    { key: 'statusUpdatedAt', header: 'Last status update', render: (lead) => lead.statusUpdatedAt ? formatDateTime(lead.statusUpdatedAt) : lead.closedAt ? formatDateTime(lead.closedAt) : '—' },
    { key: 'statusUpdateReason', header: 'Status note', render: (lead) => lead.statusUpdateReason || lead.closureReason || '—', wrap: true },
  ];

  return (
    <>
      <PageHeader title="Lead History" subtitle={`${page.totalElements} leads in your authorized scope, with available history on the original records`} />
      <div className="card">
        <FilterBar
          search
          searchPlaceholder="Lead #, customer name, phone, or email"
          filters={filtersList}
          values={filters}
          onChange={update}
          onReset={reset}
        />
        <DataTable
          rows={page.content}
          columns={columns}
          loading={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          onRowClick={(lead) => navigate(`${ROUTES.LEAD_DETAIL(lead.id)}?tab=timeline`)}
          empty={<EmptyState title="No leads found" message="No leads match the selected filters." />}
        />
        {!query.isError && <Pagination page={page.page} size={page.size} totalElements={page.totalElements} totalPages={page.totalPages} onPage={setPage} onSize={setSize} />}
      </div>
    </>
  );
}
