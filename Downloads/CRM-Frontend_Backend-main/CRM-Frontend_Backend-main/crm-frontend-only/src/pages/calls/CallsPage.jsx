import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Pagination } from '../../components/common/Pagination';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { callApi } from '../../api/callApi';
import { queryKeys } from '../../constants/queryKeys';
import { formatDateTime } from '../../utils/formatDate';

const businessDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export default function CallsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(() => Number(searchParams.get('page')) || 0);
  const query = useQuery({ queryKey: queryKeys.calls.list({}), queryFn: () => callApi.list({}) });
  const rows = useMemo(() => {
    const all = query.data?.content || [];
    const filterToday = searchParams.get('period') === 'today';
    const now = Date.now();
    const filtered = filterToday ? all.filter((call) => String(call.createdAt || '').slice(0, 10) === businessDate() && (!call.startedAt || new Date(call.startedAt).getTime() <= now)) : all;
    return filtered;
  }, [query.data, searchParams]);
  const size = 25;
  const data = { content: rows.slice(page * size, (page + 1) * size), page, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
  const changePage = (next) => { setPage(next); const params = new URLSearchParams(searchParams); params.set('page', String(next)); setSearchParams(params); };
  return <><PageHeader title="Calls" subtitle="Contact and call activity"/><div className="card"><DataTable loading={query.isLoading} error={query.error} onRetry={query.refetch} rows={data.content} columns={[{key:'startedAt',header:'Started',render:r=>formatDateTime(r.startedAt)},{key:'leadId',header:'Lead',render:r=>r.leadNumber||`Lead #${r.leadId}`},{key:'employeeId',header:'Employee',render:r=>r.employeeName||'—'},{key:'callStatus',header:'Status'},{key:'outcome',header:'Outcome'},{key:'durationSec',header:'Duration',render:r=>`${Math.round((r.durationSec||0)/60)}m`},{key:'notes',header:'Notes',wrap:true}]}/><Pagination {...data} onPage={changePage}/></div></>;
}