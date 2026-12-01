const FILTER_KEYS = ['search', 'status', 'priority', 'slaStatus'];

const clean = (value) => typeof value === 'string' && value.trim() ? value.trim() : undefined;

export function selectionFilters(params = {}) {
  return Object.fromEntries(
    FILTER_KEYS.map((key) => [key, clean(params[key])]).filter(([, value]) => value !== undefined)
  );
}

export function selectionScopeKey(filters = {}, archived = false) {
  return JSON.stringify({ archived: Boolean(archived), ...selectionFilters(filters) });
}

export function explicitSelection(ids = []) {
  return { mode: 'EXPLICIT', ids: [...new Set(ids)], excludedLeadIds: [], filters: {}, scopeKey: null, estimatedCount: 0 };
}

export function allMatchingSelection(filters, archived, estimatedCount) {
  return {
    mode: 'ALL_MATCHING',
    ids: [],
    excludedLeadIds: [],
    filters: selectionFilters(filters),
    scopeKey: selectionScopeKey(filters, archived),
    estimatedCount: Math.max(0, Number(estimatedCount) || 0),
  };
}

export function selectedCount(selection) {
  if (selection?.mode === 'ALL_MATCHING') {
    return Math.max(0, selection.estimatedCount - (selection.excludedLeadIds || []).length);
  }
  return (selection?.ids || []).length;
}

export function visibleSelectedIds(selection, visibleIds = []) {
  if (selection?.mode === 'ALL_MATCHING') {
    const excluded = new Set(selection.excludedLeadIds || []);
    return visibleIds.filter((id) => !excluded.has(id));
  }
  return selection?.ids || [];
}

export function applyVisibleSelection(selection, visibleIds = [], nextVisibleIds = []) {
  if (selection?.mode !== 'ALL_MATCHING') return explicitSelection(nextVisibleIds);

  const selected = new Set(nextVisibleIds);
  const exclusions = new Set(selection.excludedLeadIds || []);
  visibleIds.forEach((id) => {
    if (selected.has(id)) exclusions.delete(id);
    else exclusions.add(id);
  });
  return { ...selection, excludedLeadIds: [...exclusions] };
}

export function addCurrentPage(selection, visibleIds = []) {
  if (selection?.mode === 'ALL_MATCHING') {
    return applyVisibleSelection(selection, visibleIds, visibleIds);
  }
  return explicitSelection([...(selection?.ids || []), ...visibleIds]);
}

export function isGlobalSelectionStale(selection, filters, archived) {
  return selection?.mode === 'ALL_MATCHING'
    && selection.scopeKey !== selectionScopeKey(filters, archived);
}

export function permanentDeletePayload(selection) {
  if (selection?.mode === 'ALL_MATCHING') {
    return {
      selectionMode: 'ALL_MATCHING',
      filters: selection.filters || {},
      excludedLeadIds: selection.excludedLeadIds || [],
    };
  }
  return { leadIds: selection?.ids || [] };
}

export function selectionScopeLabel(selection) {
  if (selection?.mode !== 'ALL_MATCHING') return 'Explicitly selected leads';
  const filters = Object.entries(selection.filters || {})
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ');
  return filters ? `All matching leads (${filters})` : 'All matching leads in your authorized scope';
}

export function deleteSummary(result = {}) {
  return {
    deleted: Number(result.deletedCount ?? result.deletedLeadIds?.length ?? 0),
    blocked: Number(result.blockedCount ?? result.blocked?.length ?? 0),
    failed: Number(result.failedCount ?? result.failed?.length ?? 0),
    outcomes: [...(result.blocked || []), ...(result.failed || [])],
  };
}

export function canSubmitPermanentDelete(inProgress, selection) {
  return !inProgress && selectedCount(selection) > 0;
}
