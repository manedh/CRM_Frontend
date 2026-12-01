import test from 'node:test';
import assert from 'node:assert/strict';
import { toggleSelectedId, toggleVisibleSelection } from '../src/utils/toggleVisibleSelection.js';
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
  selectionScopeLabel,
  visibleSelectedIds,
} from '../src/utils/leadSelectionScope.js';

test('select all adds only visible page and keeps prior page selections', () => {
  assert.deepEqual(toggleVisibleSelection([1], [2, 3], false), [1, 2, 3]);
});

test('deselect all removes only visible rows', () => {
  assert.deepEqual(toggleVisibleSelection([1, 2, 3], [2, 3], true), [1]);
});

test('individual deselection leaves other selected rows intact', () => {
  assert.deepEqual(toggleSelectedId([1, 2], 2), [1]);
  assert.deepEqual(toggleSelectedId([1], 3), [1, 3]);
});

test('filtering or sorting visible rows does not discard selected IDs on other pages', () => {
  const afterPageChange = toggleVisibleSelection([1, 2], [3, 4], false);
  assert.deepEqual(afterPageChange, [1, 2, 3, 4]);
  assert.deepEqual(toggleVisibleSelection(afterPageChange, [3, 4], true), [1, 2]);
});

test('select current page keeps an explicit, duplicate-free selection', () => {
  assert.deepEqual(addCurrentPage(explicitSelection([1]), [2, 3, 3]).ids, [1, 2, 3]);
});

test('global filtered selection sends server filters and does not fetch every lead into the browser', () => {
  const selection = allMatchingSelection({ status: 'NOT_INTERESTED', page: 2, sort: 'createdAt,desc' }, false, 55);
  assert.deepEqual(permanentDeletePayload(selection), {
    selectionMode: 'ALL_MATCHING',
    filters: { status: 'NOT_INTERESTED' },
    excludedLeadIds: [],
  });
  assert.equal(selectedCount(selection), 55);
  assert.equal(selectionScopeLabel(selection), 'All matching leads (status: NOT_INTERESTED)');
});

test('unfiltered global selection is scoped to the authorized dataset', () => {
  const selection = allMatchingSelection({}, false, 9);
  assert.equal(selectionScopeLabel(selection), 'All matching leads in your authorized scope');
  assert.deepEqual(permanentDeletePayload(selection).filters, {});
});

test('deselecting an item from global selection creates an exclusion without losing other pages', () => {
  const selected = allMatchingSelection({ status: 'NEW' }, false, 10);
  const updated = applyVisibleSelection(selected, [1, 2, 3], [1, 3]);
  assert.deepEqual(updated.excludedLeadIds, [2]);
  assert.deepEqual(visibleSelectedIds(updated, [1, 2, 3, 4]), [1, 3, 4]);
  assert.equal(selectedCount(updated), 9);
});

test('filter changes invalidate global selection while sorting and pagination do not', () => {
  const selection = allMatchingSelection({ status: 'NEW' }, false, 10);
  assert.equal(isGlobalSelectionStale(selection, { status: 'NEW', page: 3, sort: 'customerName,asc' }, false), false);
  assert.equal(isGlobalSelectionStale(selection, { status: 'LOST' }, false), true);
});

test('empty selection and duplicate submissions cannot submit permanent deletion', () => {
  assert.equal(canSubmitPermanentDelete(false, explicitSelection()), false);
  assert.equal(canSubmitPermanentDelete(true, allMatchingSelection({}, false, 3)), false);
  assert.equal(canSubmitPermanentDelete(false, allMatchingSelection({}, false, 3)), true);
});

test('partial deletion summary keeps blocked and failed lead reasons inspectable', () => {
  const summary = deleteSummary({
    deletedLeadIds: [1],
    blocked: [{ leadId: 2, reason: 'call history' }],
    failed: [{ leadId: 3, reason: 'Deletion failed' }],
  });
  assert.deepEqual(summary, {
    deleted: 1,
    blocked: 1,
    failed: 1,
    outcomes: [{ leadId: 2, reason: 'call history' }, { leadId: 3, reason: 'Deletion failed' }],
  });
});
