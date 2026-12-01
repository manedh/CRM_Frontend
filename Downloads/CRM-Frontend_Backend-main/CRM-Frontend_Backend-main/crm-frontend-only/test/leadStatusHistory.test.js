import test from 'node:test';
import assert from 'node:assert/strict';
import {
  leadStatusHistoryCellValue,
  toLeadStatusHistoryTableRow,
} from '../src/utils/leadStatusHistory.js';

test('maps persisted status-history fields without changing their values', () => {
  const changedAt = '2026-10-18T14:53:00';
  const row = toLeadStatusHistoryTableRow({
    id: 9,
    fromStatus: 'CONTACTED',
    toStatus: 'INTERESTED',
    changedBy: 71,
    changedByName: 'Employee Name',
    reason: 'Customer is interested',
    changedAt,
  });

  assert.equal(row.from, 'CONTACTED');
  assert.equal(row.to, 'INTERESTED');
  assert.equal(row.byName, 'Employee Name');
  assert.equal(row.reason, 'Customer is interested');
  assert.equal(row.changedAt, changedAt);
});

test('preserves an initial status and leaves an absent optional reason blank for the UI', () => {
  const row = toLeadStatusHistoryTableRow({ fromStatus: null, toStatus: 'NEW', reason: null });

  assert.equal(row.from, null);
  assert.equal(row.to, 'NEW');
  assert.equal(row.byName, null);
  assert.equal(row.reason, null);
  assert.equal(leadStatusHistoryCellValue(row.from), '—');
  assert.equal(leadStatusHistoryCellValue(row.reason), '—');
});

test('continues to map existing mock history rows', () => {
  const row = toLeadStatusHistoryTableRow({
    from: 'NEW', to: 'ASSIGNED', by: { name: 'Employee Name' }, reason: null,
  });

  assert.equal(row.from, 'NEW');
  assert.equal(row.to, 'ASSIGNED');
  assert.equal(row.byName, 'Employee Name');
});
