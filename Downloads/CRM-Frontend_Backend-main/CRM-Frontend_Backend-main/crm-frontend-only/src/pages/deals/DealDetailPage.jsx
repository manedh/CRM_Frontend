import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, KeyValue } from '../../components/common/Tabs';
import { ErrorState } from '../../components/common/ErrorState';
import { Button } from '../../components/common/Button';
import { dealApi } from '../../api/dealApi';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDateTime } from '../../utils/formatDate';
import { ROUTES } from '../../constants/routes';

export default function DealDetailPage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ['deals', 'detail', id], queryFn: () => dealApi.get(id) });
  const deal = query.data;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (!deal) return <div className="state">Loading deal...</div>;
  return <div className="stack">
    <PageHeader title={deal.dealNumber || 'Deal details'} subtitle="Finalized disbursement" actions={<Link to={ROUTES.DEALS}><Button variant="secondary" icon={ArrowLeft}>All deals</Button></Link>} />
    <Card title="Disbursement details">
      <KeyValue items={[
        ['Status', deal.status], ['Customer', deal.customer?.name], ['Customer number', deal.customer?.customerNumber],
        ['Lead', deal.lead?.leadNumber], ['Application', deal.application?.applicationNumber],
        ['Lender', deal.lender?.name], ['Owner', deal.employee?.name],
        ['Disbursed amount', formatCurrency(deal.disbursedAmount)], ['Commission', formatCurrency(deal.commissionAmount)],
        ['Finalized', formatDateTime(deal.finalizedAt)],
      ]} />
      {deal.application?.id && <p style={{ marginTop: 16 }}><Link to={ROUTES.APPLICATION_DETAIL(deal.application.id)}>Open application</Link></p>}
    </Card>
  </div>;
}
