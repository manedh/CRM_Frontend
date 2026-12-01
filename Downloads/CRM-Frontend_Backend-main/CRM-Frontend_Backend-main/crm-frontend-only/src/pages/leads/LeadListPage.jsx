import {useI18n} from '../../i18n/I18nContext';

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useQuery,
  keepPreviousData,
  useQueryClient,
} from '@tanstack/react-query';
import { Plus, Download, Upload, Trash2, Archive, RotateCcw } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader';
import { FilterBar } from '../../components/common/FilterBar';
import { DataTable } from '../../components/common/DataTable';
import { Pagination } from '../../components/common/Pagination';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { PermissionGuard } from '../../components/common/PermissionGuard';
import { NewLeadDrawer } from '../../components/leads/NewLeadDrawer';
import { LeadImportDialog } from '../../components/leads/LeadImportDialog';

import {
  StatusBadge,
  PriorityBadge,
  SlaBadge,
  OwnershipBadge,
} from '../../components/badges/StatusBadge';

import { leadApi } from '../../api/leadApi';
import { queryKeys } from '../../constants/queryKeys';
import { ROUTES } from '../../constants/routes';
import { P } from '../../constants/permissions';

import {
  LEAD_STATUS_OPTIONS,
  SLA_OPTIONS,
} from '../../constants/leadStatuses';

import { PRIORITY_OPTIONS } from '../../constants/priorities';
import { usePagination } from '../../hooks/usePagination';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { formatPhone } from '../../utils/formatPhone';
import { formatDate, timeAgo } from '../../utils/formatDate';
import { calculateAgeDisplay } from '../../utils/calculateAgeDisplay';
import { assignedDateFilterPatch, leadListIsLoading } from '../../utils/leadListFilters';
import {
  addCurrentPage,
  allMatchingSelection,
  applyVisibleSelection,
  canSubmitPermanentDelete,
  deleteSummary,
  explicitSelection,
  isGlobalSelectionStale,
  permanentDeletePayload,
  selectedCount,
  selectionFilters,
  selectionScopeLabel,
  visibleSelectedIds,
} from '../../utils/leadSelectionScope';

export default function LeadListPage() {
  const {t}=useI18n();
  const {
    params,
    update,
    setPage,
    setSize,
    setSort,
  } = usePagination({
    sort: 'createdAt,desc',
  });

  const nav = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selection, setSelection] = useState(() => explicitSelection());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteAction, setDeleteAction] = useState('archive');
  const [deleteInProgress, setDeleteInProgress] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [lastDeleteSummary, setLastDeleteSummary] = useState(null);
  const [assignedDates, setAssignedDates] = useState({
    from: params.assignedFrom || '',
    to: params.assignedTo || '',
  });
  const [assignedDateError, setAssignedDateError] = useState('');
  const selectionInitialized = useRef(false);
  const canDeleteLeads = ['SUPER_ADMIN', 'ADMIN', 'TEAM_LEADER'].includes(String(user?.role || '').toUpperCase());
  const canPermanentlyDeleteLeads = ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
  const canImport = ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
  const isSuperAdmin = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';

  useEffect(() => {
    setAssignedDates({ from: params.assignedFrom || '', to: params.assignedTo || '' });
    setAssignedDateError('');
  }, [params.assignedFrom, params.assignedTo]);

  const dateInBusinessZone = (daysAgo = 0) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) - daysAgo))
      .toISOString().slice(0, 10);
  };

  const applyAssignedDates = (from = assignedDates.from, to = assignedDates.to) => {
    if (from && to && from > to) {
      setAssignedDateError('Assigned From must be on or before Assigned To.');
      return;
    }
    setAssignedDateError('');
    update(assignedDateFilterPatch(from, to));
  };

  // Fetch leads
  const q = useQuery({
    queryKey: [...queryKeys.leads.list(params), showArchived ? 'archived' : 'active'],

    queryFn: async () => {
      const result = showArchived ? await leadApi.archived(params) : await leadApi.list(params);
      return result;
    },

    placeholderData: keepPreviousData,
  });

  // Normalize array or paginated API response
  const normalizedData = (() => {
    if (!q.data) {
      return {
        content: [],
        page: 0,
        size: Number(params.size) || 25,
        totalElements: 0,
        totalPages: 0,
      };
    }

    if (Array.isArray(q.data)) {
      const size = Number(params.size) || 25;
      const page = Number(params.page) || 0;

      return {
        content: q.data,
        page,
        size,
        totalElements: q.data.length,
        totalPages: Math.ceil(q.data.length / size),
      };
    }

    const content = Array.isArray(q.data.content)
      ? q.data.content
      : [];

    const size =
      Number(q.data.size ?? params.size) || 25;

    return {
      content,
      page: Number(q.data.page ?? params.page) || 0,
      size,
      totalElements: Number(
        q.data.totalElements ?? content.length
      ),
      totalPages: Number(
        q.data.totalPages ??
        Math.ceil(content.length / size)
      ),
    };
  })();

  const currentFilters = selectionFilters(params);
  const visibleLeadIds = normalizedData.content.map((lead) => lead.id);
  const selectedLeadCount = selectedCount(selection);
  const tableSelectedLeadIds = visibleSelectedIds(selection, visibleLeadIds);
  const isAllMatching = selection.mode === 'ALL_MATCHING';

  useEffect(() => {
    if (!selectionInitialized.current) {
      selectionInitialized.current = true;
      return;
    }
    if (isGlobalSelectionStale(selection, currentFilters, showArchived)) {
      setSelection(explicitSelection());
      toast.info('All-matching selection was cleared because the filter scope changed.');
    }
  }, [currentFilters, selection, showArchived, toast]);

  const handleTableSelection = (nextVisibleIds) => {
    setSelection((current) => applyVisibleSelection(current, visibleLeadIds, nextVisibleIds));
  };

  const selectCurrentPage = () => {
    if (!visibleLeadIds.length) return;
    setSelection((current) => addCurrentPage(current, visibleLeadIds));
  };

  const selectAllMatching = () => {
    if (!normalizedData.totalElements) return;
    setSelection(allMatchingSelection(currentFilters, showArchived, normalizedData.totalElements));
    setLastDeleteSummary(null);
  };

  const clearSelection = () => setSelection(explicitSelection());

  // Filters
  const filters = [
    {
      key: 'status',
      label: 'Status',
      options: LEAD_STATUS_OPTIONS,
    },
    {
      key: 'priority',
      label: 'Priority',
      options: PRIORITY_OPTIONS,
    },
    {
      key: 'slaStatus',
      label: 'SLA',
      options: SLA_OPTIONS,
    },
  ];

  // Table columns
  const cols = [
    {
      key: 'leadNumber',
      header: 'Lead #',
      sortable: true,
    },

    {
      key: 'customerName',
      header: 'Customer',
      sortable: true,
      render: (lead) => lead.customerName || '—',
    },

    {
      key: 'phone',
      header: 'Phone',
      render: (lead) =>
        lead.phone ? formatPhone(lead.phone) : '—',
    },

    {
      key: 'product',
      header: 'Product',
      render: (lead) =>
        lead.productName ||
        lead.product?.name ||
        '—',
    },

    {
      key: 'owner',
      header: 'Owner',
      render: (lead) => (
        <OwnershipBadge
          owner={
            lead.owner ||
            (lead.ownerName
              ? { name: lead.ownerName }
              : null)
          }
        />
      ),
    },

    {
      key: 'priority',
      header: 'Priority',
      render: (lead) => (
        <PriorityBadge priority={lead.priority} />
      ),
    },

    {
      key: 'status',
      header: 'Status',
      render: (lead) => (
        <StatusBadge status={lead.status} />
      ),
    },

    {
      key: 'ageHours',
      header: 'Age',
      render: (lead) => calculateAgeDisplay(lead),
    },

    // SLA deadline: support camelCase and snake_case
    {
      key: 'slaDueAt',
      header: 'SLA Deadline',
      render: (lead) => {
        const deadline =
          lead.slaDueAt ?? lead.sla_due_at;

        if (deadline) {
          return formatDate(deadline);
        }

        return lead.slaStatus
          ? <SlaBadge status={lead.slaStatus} />
          : '—';
      },
    },

    // Next action date and relative time
    {
      key: 'nextActionAt',
      header: 'Next Action',
      render: (lead) => {
        const nextAction =
          lead.nextActionAt ?? lead.next_action_at;

        if (!nextAction) {
          return '—';
        }

        return (
          <span>
            {formatDate(nextAction)}
            <div className="cell-sub">
              {timeAgo(nextAction)}
            </div>
          </span>
        );
      },
    },

    {
      key: 'createdAt',
      header: 'Created',
      render: (lead) =>
        formatDate(lead.createdAt ?? lead.created_at),
    },
    ...(canDeleteLeads ? [{
      key: 'leadActions',
      header: 'Actions',
      render: (lead) => <div className="row" onClick={(event) => event.stopPropagation()}>
        {showArchived ? <Button variant="secondary" size="sm" icon={RotateCcw} disabled={deleteInProgress} onClick={async () => {
          try {
            await leadApi.restore(lead.id);
            toast.success(`Lead ${lead.leadNumber} restored.`);
            await Promise.all([qc.invalidateQueries({ queryKey: queryKeys.leads.all }), qc.invalidateQueries({ queryKey: [...queryKeys.leads.list(params), 'archived'] })]);
          } catch (error) { toast.error(error.message || 'Could not restore this lead.'); }
        }}>Restore</Button> : <Button variant="secondary" size="sm" icon={Archive} disabled={deleteInProgress} onClick={() => {
          setSelection(explicitSelection([lead.id])); setDeleteAction('archive'); setDeleteDialogOpen(true);
        }}>Archive</Button>}
        {canPermanentlyDeleteLeads && <Button variant="danger" size="sm" icon={Trash2} disabled={deleteInProgress} onClick={() => {
          setSelection(explicitSelection([lead.id])); setDeleteAction('permanent'); setDeleteDialogOpen(true);
        }}>Delete permanently</Button>}
      </div>,
    }] : []),
  ];

  // Handle newly created lead
  const created = async (lead) => {
    setNewLeadOpen(false);

    if (!lead?._openOnly) {
      toast.success(
        `Lead ${lead?.leadNumber || ''} created successfully`
      );
    }

    await qc.invalidateQueries({
      queryKey: queryKeys.leads.all,
    });

    await qc.invalidateQueries({
      queryKey: queryKeys.dashboard.all,
    });

    if (lead?.id) {
      nav(ROUTES.LEAD_DETAIL(lead.id));
    }
  };

  return (
    <>
      <PageHeader
        title="Leads"
        subtitle={
          q.isLoading
            ? 'Loading leads...'
            : `${normalizedData.totalElements} leads in your scope`
        }
        actions={
          <>
            {canImport && <Button variant="secondary" icon={Upload} onClick={() => setImportOpen(true)}>Import Leads</Button>}
            {canDeleteLeads && <Button variant="secondary" onClick={() => setShowArchived((current) => !current)}>{showArchived ? 'Show active leads' : 'Show archived leads'}</Button>}
            {canDeleteLeads && normalizedData.content.length > 0 && <Button variant="secondary" onClick={selectCurrentPage} disabled={deleteInProgress}>Select current page</Button>}
            {isSuperAdmin && !showArchived && normalizedData.totalElements > 0 && <Button variant="secondary" onClick={selectAllMatching} disabled={deleteInProgress}>Select all matching leads</Button>}
            {canDeleteLeads && selectedLeadCount > 0 && <>
              <span aria-live="polite">{selectedLeadCount} selected · {selectionScopeLabel(selection)}</span>
              <Button variant="secondary" onClick={clearSelection} disabled={deleteInProgress}>Clear selection</Button>
              {!showArchived && !isAllMatching && <Button variant="secondary" icon={Archive} onClick={() => { setDeleteAction('archive'); setDeleteDialogOpen(true); }} disabled={deleteInProgress}>Archive Selected</Button>}
              {canPermanentlyDeleteLeads && <Button variant="danger" icon={Trash2} onClick={() => { setDeleteAction('permanent'); setDeleteDialogOpen(true); }} disabled={deleteInProgress}>Delete Selected Permanently</Button>}
            </>}
            <PermissionGuard perm={P.LEAD_EXPORT}>
              <Button
                variant="secondary"
                icon={Download}
                onClick={() => leadApi.export(normalizedData.content)}
              >
                Export current page
              </Button>
            </PermissionGuard>

            <PermissionGuard perm={P.LEAD_CREATE}>
              <Button
                icon={Plus}
                onClick={() => setNewLeadOpen(true)}
                data-testid="add-lead-button"
              >
                Add Lead
              </Button>
            </PermissionGuard>
          </>
        }
      />

      <div className="card">
        <FilterBar
          search
          searchPlaceholder="Lead #, name, phone, email"
          filters={filters}
          values={params}
          onChange={update}
          onReset={() =>
            nav(ROUTES.LEADS, { replace: true })
          }
        />

        {!showArchived && <div className="row" style={{ gap: 12, alignItems: 'end', flexWrap: 'wrap', padding: '0 16px 16px' }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>{t('Assigned From')}</span>
            <input className="input" type="date" value={assignedDates.from} onChange={(event) => setAssignedDates((current) => ({ ...current, from: event.target.value }))} />
          </label>
          <label style={{ display: 'grid', gap: 4 }}>
            <span>{t('Assigned To')}</span>
            <input className="input" type="date" value={assignedDates.to} onChange={(event) => setAssignedDates((current) => ({ ...current, to: event.target.value }))} />
          </label>
          <Button variant="secondary" onClick={() => applyAssignedDates(dateInBusinessZone(), dateInBusinessZone())}>Today</Button>
          <Button variant="secondary" onClick={() => applyAssignedDates(dateInBusinessZone(1), dateInBusinessZone(1))}>Yesterday</Button>
          <Button onClick={() => applyAssignedDates()}>Apply</Button>
          {(params.assignedFrom || params.assignedTo) && <Button variant="secondary" onClick={() => { setAssignedDates({ from: '', to: '' }); setAssignedDateError(''); nav(ROUTES.LEADS, { replace: true }); }}>Clear Filters</Button>}
          {assignedDateError && <span role="alert" style={{ color: 'var(--color-danger, #b42318)' }}>{assignedDateError}</span>}
        </div>}

        <DataTable
          columns={cols}
          rows={normalizedData.content}
          selectable={canDeleteLeads}
          selected={tableSelectedLeadIds}
          onSelect={handleTableSelection}
          loading={leadListIsLoading(q)}
          error={q.error}
          onRetry={q.refetch}
          sort={params.sort}
          onSort={setSort}
          onRowClick={(lead) =>
            nav(showArchived
              ? `${ROUTES.LEAD_DETAIL(lead.id)}?archived=true&leadNumber=${encodeURIComponent(lead.leadNumber || '')}`
              : ROUTES.LEAD_DETAIL(lead.id))
          }
        />

        <Pagination
          page={normalizedData.page}
          size={normalizedData.size}
          totalElements={normalizedData.totalElements}
          totalPages={normalizedData.totalPages}
          onPage={setPage}
          onSize={setSize}
        />
      </div>

      {lastDeleteSummary && (lastDeleteSummary.blocked || lastDeleteSummary.failed) > 0 && (
        <div className="card" role="status" aria-live="polite">
          <strong>Permanent deletion summary</strong>
          <p>{lastDeleteSummary.deleted} deleted, {lastDeleteSummary.blocked} blocked, {lastDeleteSummary.failed} failed.</p>
          <ul>
            {lastDeleteSummary.outcomes.map((outcome) => (
              <li key={`${outcome.status || 'OUTCOME'}-${outcome.leadId}`}>Lead #{outcome.leadId}: {outcome.reason}</li>
            ))}
          </ul>
        </div>
      )}

      <NewLeadDrawer
        open={newLeadOpen}
        onClose={() => setNewLeadOpen(false)}
        onCreated={created}
      />
      {canImport && <LeadImportDialog open={importOpen} onClose={() => setImportOpen(false)} />}
      <Modal
        open={deleteDialogOpen}
        onClose={() => !deleteInProgress && setDeleteDialogOpen(false)}
        title={deleteAction === 'archive' ? `Archive ${selectedLeadCount} lead${selectedLeadCount === 1 ? '' : 's'}?` : `Permanently delete ${selectedLeadCount} lead${selectedLeadCount === 1 ? '' : 's'}?`}
        footer={<>
          <Button variant="secondary" onClick={() => setDeleteDialogOpen(false)} disabled={deleteInProgress}>Cancel</Button>
          <Button variant="danger" icon={deleteAction === 'archive' ? Archive : Trash2} loading={deleteInProgress} onClick={async () => {
            if (deleteAction === 'permanent' && !canSubmitPermanentDelete(deleteInProgress, selection)) return;
            if (deleteAction === 'archive' && (deleteInProgress || !selection.ids.length)) return;
            setDeleteInProgress(true);
            try {
              const result = deleteAction === 'archive'
                ? await leadApi.deleteMany(selection.ids)
                : await leadApi.permanentlyDeleteMany({ ...permanentDeletePayload(selection), archived: showArchived });
              const deletedIds = result.deletedLeadIds || [];
              const summary = deleteAction === 'permanent' ? deleteSummary(result) : null;
              if (deleteAction === 'permanent') setLastDeleteSummary(summary);
              if (isAllMatching) clearSelection();
              else setSelection((current) => explicitSelection((current.ids || []).filter((id) => !deletedIds.includes(id))));
              if (deletedIds.length) {
                toast.success(deleteAction === 'archive'
                  ? `${deletedIds.length} lead${deletedIds.length === 1 ? '' : 's'} archived; history was retained.`
                  : `${deletedIds.length} lead${deletedIds.length === 1 ? '' : 's'} permanently deleted.`);
                await Promise.all([
                  qc.invalidateQueries({ queryKey: queryKeys.leads.all }),
                  qc.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
                ]);
              }
              if (deleteAction === 'permanent' && (summary.blocked || summary.failed)) {
                toast.error(`${summary.blocked} blocked and ${summary.failed} failed. Review the deletion summary below.`);
              } else if (deleteAction === 'archive' && (result.failed || []).length) {
                toast.error(`${result.failed.length} lead${result.failed.length === 1 ? '' : 's'} could not be archived.`);
              }
              setDeleteDialogOpen(false);
            } catch (error) {
              toast.error(error.message || 'Could not delete the selected leads.');
            } finally {
              setDeleteInProgress(false);
            }
          }}>{deleteAction === 'archive' ? 'Archive' : 'Permanently delete'} {selectedLeadCount}</Button>
        </>}
      >
        <p><strong>Selection scope:</strong> {selectionScopeLabel(selection)}.</p>
        {isAllMatching && <p>This is an estimate of {selectedLeadCount} matching leads. The backend re-evaluates the filter and authorization scope when deletion starts.</p>}
        {deleteAction === 'archive' ? <p>The selected lead{selectedLeadCount === 1 ? '' : 's'} will be archived and can be restored later. Related history will be retained.</p> : <p><strong>This permanently deletes the selected lead records and cannot be undone.</strong> Applications, calls, follow-ups, status history, and duplicate references remain protected. For Super Admin, assignment history is retained as an audit snapshot while the lead record is removed.</p>}
      </Modal>
    </>
  );
}

