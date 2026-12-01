
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { PageHeader } from '../../components/common/PageHeader';
import { Tabs, KeyValue } from '../../components/common/Tabs';
import { DataTable } from '../../components/common/DataTable';
import { ActivityTimeline } from '../../components/common/ActivityTimeline';
import { QueryBoundary } from '../../components/common/QueryBoundary';

import {
  StatusBadge,
  PriorityBadge,
  SlaBadge,
  OwnershipBadge,
} from '../../components/badges/StatusBadge';

import { leadApi } from '../../api/leadApi';
import { followUpApi } from '../../api/followUpApi';
import { LeadActions } from '../../components/leads/LeadActions';
import { LeadEditDialog } from '../../components/leads/LeadEditDialog';
import { Button } from '../../components/common/Button';
import { PermissionGuard } from '../../components/common/PermissionGuard';
import { P } from '../../constants/permissions';

import { FOLLOWUP_STATUS } from '../../constants/applicationStatuses';
import { queryKeys } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';

import { formatDateTime } from '../../utils/formatDate';
import { formatPhone } from '../../utils/formatPhone';
import { formatCurrency } from '../../utils/formatCurrency';
import { calculateAgeDisplay } from '../../utils/calculateAgeDisplay';
import {
  leadStatusHistoryCellValue,
  toLeadStatusHistoryTableRow,
} from '../../utils/leadStatusHistory';

const TAB_LABELS = {
  overview: 'Overview',
  timeline: 'Timeline',
  calls: 'Calls',
  'follow-ups': 'Follow-ups',
  assignments: 'Assignments',
  'status-history': 'Status history',
};

const tabs = Object.entries(TAB_LABELS).map(([key, label]) => ({
  key,
  label,
}));

const displayValue = (value) => {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  return value;
};

const getDateValue = (value) => {
  if (!value) return '—';

  return formatDateTime(value);
};

export default function LeadDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isArchived = searchParams.get('archived') === 'true';
  const archivedLeadNumber = searchParams.get('leadNumber');
  const requestedTab = TAB_LABELS[searchParams.get('tab')] ? searchParams.get('tab') : 'overview';
  const [tab, setTab] = useState(requestedTab);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => setTab(requestedTab), [id, requestedTab]);

  const q = useQuery({
    queryKey: queryKeys.leads.detail(id),
    queryFn: () => leadApi.get(id),
    enabled: Boolean(id) && !isArchived,
  });
  const historyQuery = useQuery({
    queryKey: queryKeys.leads.timeline(id),
    queryFn: () => leadApi.timeline(id),
    enabled: Boolean(id) && isArchived,
  });

  if (isArchived) {
    return (
      <div className="stack">
        <PageHeader
          title={`${archivedLeadNumber || `Lead #${id}`} · Archived history`}
          breadcrumb={[
            { label: 'Leads', to: ROUTES.LEADS },
            { label: archivedLeadNumber || `Lead #${id}` },
          ]}
        />
        <div className="card card-body">
          <QueryBoundary query={historyQuery}>
            {(events) => <ActivityTimeline events={Array.isArray(events) ? events : []} />}
          </QueryBoundary>
        </div>
      </div>
    );
  }

  const l = q.data;

  if (q.isLoading) {
    return <div className="state">Loading lead…</div>;
  }

  if (q.isError) {
    return (
      <div className="state text-danger">
        {q.error?.message || 'Failed to load lead details.'}
      </div>
    );
  }

  if (!l) {
    return <div className="state">Lead details not found.</div>;
  }

  const customerName = l.customerName || 'Unknown Customer';
  const ownerName = l.owner?.name || l.ownerName || null;

  const owner = l.owner || (
    ownerName ? { name: ownerName } : null
  );

  const productName = l.product?.name || l.productName;
  const sourceName = l.source?.name || l.sourceName;
  const campaignName = l.campaign?.name || l.campaignName;
  const departmentName =
    l.department?.name || l.departmentName || l.department;

  const nextAction = l.nextActionAt
    ? getDateValue(l.nextActionAt)
    : displayValue(l.nextAction);

  const slaStatus =
    l.slaStatus ||
    (l.slaBreached === true
      ? 'BREACHED'
      : l.slaDueAt || l.sla_due_at
        ? 'ON_TRACK'
        : undefined);

  return (
    <div className="stack">
      <PageHeader
        title={`${displayValue(l.leadNumber)} · ${customerName}`}
        breadcrumb={[
          { label: 'Leads', to: ROUTES.LEADS },
          { label: displayValue(l.leadNumber) },
        ]}
        actions={<div className="row wrap"><LeadActions lead={l} /><PermissionGuard perm={P.LEAD_EDIT}><Button variant="secondary" onClick={() => setEditOpen(true)}>Edit Lead</Button></PermissionGuard></div>}
      >
        <div className="row wrap" style={{ marginTop: 10 }}>
          <StatusBadge status={l.status} />
          <PriorityBadge priority={l.priority} />
          <SlaBadge status={slaStatus} />

          <span className="muted">Owner:</span>
          <OwnershipBadge owner={owner} />

          <span className="muted">
            · Age {calculateAgeDisplay(l)}
          </span>
        </div>
      </PageHeader>

      <div className="card">
        <Tabs
          tabs={tabs}
          active={tab}
          onChange={setTab}
        />

        <div className="card-body">
          {tab === 'overview' && (
            <>
            <KeyValue
              items={[
                [
                  'Phone',
                  l.phone
                    ? formatPhone(l.phone)
                    : '—',
                ],
                ['Email', displayValue(l.email)],
                ['Product', displayValue(productName)],
                ['Source', displayValue(sourceName)],
                ['Campaign', displayValue(campaignName)],
                [
                  'Requested',
                  l.requestedAmount != null
                    ? formatCurrency(l.requestedAmount)
                    : '—',
                ],
                ['City', displayValue(l.city)],
                ['Department', displayValue(departmentName)],
                [
                  'Created by',
                  l.createdBy?.name ||
                    l.createdByName ||
                    'System',
                ],
                ['Created', getDateValue(l.createdAt)],
                [
                  'Last contact',
                  getDateValue(l.lastContactAt || l.firstContactAt),
                ],
                ['Next action', nextAction],
                ['SLA due', getDateValue(l.slaDueAt || l.sla_due_at)],
                ['Notes', displayValue(l.notes)],
              ]}
            />
            <LeadCustomFields leadId={id} />
            </>
          )}

          {tab === 'timeline' && (
            <Tab
              qk={queryKeys.leads.timeline(id)}
              fn={() => leadApi.timeline(id)}
            >
              {(d) => (
                <ActivityTimeline events={Array.isArray(d) ? d : []} />
              )}
            </Tab>
          )}

          {tab === 'calls' && (
            <Tab
              qk={queryKeys.leads.calls(id)}
              fn={() => leadApi.calls(id)}
            >
              {(d) => (
                <DataTable
                  rows={Array.isArray(d) ? d : []}
                  columns={[
                    {
                      key: 'startedAt',
                      header: 'When',
                      render: (x) => getDateValue(x.startedAt),
                    },
                    {
                      key: 'employee',
                      header: 'Employee',
                      render: (x) =>
                        displayValue(x.employee?.name || x.employeeName),
                    },
                    { key: 'outcome', header: 'Outcome' },
                    {
                      key: 'durationSec',
                      header: 'Duration',
                      render: (x) =>
                        `${Math.round((x.durationSec || 0) / 60)}m`,
                    },
                    { key: 'notes', header: 'Notes', wrap: true },
                  ]}
                />
              )}
            </Tab>
          )}

          {tab === 'follow-ups' && (
            <Tab
              qk={queryKeys.followups.team({ leadId: id })}
              fn={() =>
                followUpApi.listForLead(id)
              }
            >
              {(d) => (
                <DataTable
                  rows={Array.isArray(d) ? d : []}
                  columns={[
                    {
                      key: 'dueAt',
                      header: 'Due',
                      render: (x) => getDateValue(x.dueAt),
                    },
                    {
                      key: 'assignee',
                      header: 'Assigned to',
                      render: (x) =>
                        displayValue(x.assignee?.name || x.assigneeName || (x.employeeId ? `Employee #${x.employeeId}` : null)),
                    },
                    {
                      key: 'priority',
                      header: 'Priority',
                      render: (x) => (
                        <PriorityBadge priority={x.priority} />
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (x) => (
                        <StatusBadge
                          status={x.status}
                          map={FOLLOWUP_STATUS}
                        />
                      ),
                    },
                    {
                      key: 'completionNote',
                      header: 'Note',
                      wrap: true,
                    },
                  ]}
                />
              )}
            </Tab>
          )}

          {tab === 'assignments' && (
            <Tab
              qk={queryKeys.leads.assignments(id)}
              fn={() => leadApi.assignments(id)}
            >
              {(d) => (
                <DataTable
                  rows={Array.isArray(d) ? d : []}
                  columns={[
                    {
                      key: 'from',
                      header: 'From',
                      render: (x) =>
                        x.from?.name || x.fromName || 'Unassigned',
                    },
                    {
                      key: 'to',
                      header: 'To',
                      render: (x) =>
                        displayValue(x.to?.name || x.toName),
                    },
                    {
                      key: 'by',
                      header: 'By',
                      render: (x) =>
                        displayValue(x.by?.name || x.byName),
                    },
                    { key: 'reason', header: 'Reason' },
                    {
                      key: 'assignedAt',
                      header: 'When',
                      render: (x) => getDateValue(x.assignedAt),
                    },
                  ]}
                />
              )}
            </Tab>
          )}

          {tab === 'status-history' && (
            <Tab
              qk={queryKeys.leads.statusHistory(id)}
              fn={() => leadApi.statusHistory(id)}
            >
              {(d) => (
                <DataTable
                  rows={Array.isArray(d) ? d.map(toLeadStatusHistoryTableRow) : []}
                  columns={[
                    { key: 'from', header: 'From', render: (x) => leadStatusHistoryCellValue(x.from) },
                    { key: 'to', header: 'To', render: (x) => leadStatusHistoryCellValue(x.to) },
                    {
                      key: 'by',
                      header: 'By',
                      render: (x) => leadStatusHistoryCellValue(x.byName),
                    },
                    { key: 'reason', header: 'Reason', render: (x) => leadStatusHistoryCellValue(x.reason) },
                    {
                      key: 'changedAt',
                      header: 'When',
                      render: (x) => getDateValue(x.changedAt),
                    },
                  ]}
                />
              )}
            </Tab>
          )}
        </div>
      </div>
      <LeadEditDialog lead={l} open={editOpen} onClose={() => setEditOpen(false)} />
    </div>
  );
}

function LeadCustomFields({ leadId }) {
  const definitions = useQuery({ queryKey: ['lead-custom-field-definitions'], queryFn: leadApi.customFieldDefinitions });
  const values = useQuery({ queryKey: ['lead-custom-field-values', leadId], queryFn: () => leadApi.customFieldValues(leadId) });
  const entries = (definitions.data || []).filter((field) => values.data?.[field.fieldKey] !== undefined);
  if (definitions.isError || values.isError) return <div className="state error">Could not load custom lead fields.</div>;
  if (definitions.isLoading || values.isLoading || !entries.length) return null;
  return <section className="stack"><h3>Custom fields</h3><KeyValue items={entries.map((field) => [field.label, values.data[field.fieldKey]])} /></section>;
}

function Tab({ qk, fn, children }) {
  const q = useQuery({
    queryKey: qk,
    queryFn: fn,
  });

  return (
    <QueryBoundary query={q}>
      {children}
    </QueryBoundary>
  );
}
