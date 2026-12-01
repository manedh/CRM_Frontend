import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, KeyValue } from '../../components/common/Tabs';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { customerApi } from '../../api/customerApi';
import { queryKeys } from '../../constants/queryKeys';
import { formatPhone } from '../../utils/formatPhone';
import { formatDate } from '../../utils/formatDate';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: queryKeys.customers.detail(id),
    queryFn: () => customerApi.get(id),
  });
  const customer = query.data;

  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (!customer) return <div className="state">Loading customer...</div>;

  const items = [
    ['Phone', customer.phone ? formatPhone(customer.phone) : null],
    ['Alternate phone', customer.alternatePhone ? formatPhone(customer.alternatePhone) : null],
    ['Email', customer.email],
    ['Date of birth', customer.dobIfRequired ? formatDate(customer.dobIfRequired) : null],
    ['Address', customer.address],
    ['Created', customer.createdAt ? formatDate(customer.createdAt) : null],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '');

  return (
    <div className="stack">
      <PageHeader title={(customer.customerNumber || 'Customer') + ' · ' + (customer.name || '')} subtitle="Customer profile" />
      <Card title="Profile">
        <KeyValue items={items} />
      </Card>
      <Card title="Applications">
        {Array.isArray(customer.applications)
          ? customer.applications.length
            ? <div className="state">{customer.applications.length} related application(s) are included in this response.</div>
            : <EmptyState title="No applications returned" message="The customer response contains no related application records." />
          : <EmptyState title="Application links are unavailable" message="The current customer API response does not include related application records." />}
      </Card>
    </div>
  );
}