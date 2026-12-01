import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeadEditStatusChange, getLeadEditStatusOptions } from '../src/utils/leadEditStatus.js';

test('edit status options include current status and only backend allowed transitions', () => {
  assert.deepEqual(getLeadEditStatusOptions('interested', [
    { status: 'FOLLOW_UP' },
    { status: 'CLOSED', requiresReason: true },
  ]), ['INTERESTED', 'FOLLOW_UP', 'CLOSED']);
});

test('edit status change sends only the selected allowed transition and required reason', () => {
  assert.deepEqual(buildLeadEditStatusChange({
    currentStatus: 'INTERESTED',
    selectedStatus: 'CLOSED',
    allowedTransitions: [{ status: 'CLOSED', requiresReason: true }],
    reason: 'Customer requested closure',
  }), { status: 'CLOSED', note: 'Customer requested closure', reviewAt: undefined });
});

test('edit status change rejects transitions missing from backend allowedTransitions', () => {
  assert.throws(() => buildLeadEditStatusChange({
    currentStatus: 'INTERESTED',
    selectedStatus: 'DISBURSED',
    allowedTransitions: [{ status: 'FOLLOW_UP' }],
  }), /no longer allowed/);
});

test('edit status change validates transition-specific reason and future review date', () => {
  const requiresReason = [{ status: 'CLOSED', requiresReason: true }];
  assert.throws(() => buildLeadEditStatusChange({ currentStatus: 'NEW', selectedStatus: 'CLOSED', allowedTransitions: requiresReason }), /reason is required/);

  const requiresReview = [{ status: 'ON_HOLD', requiresReviewDate: true }];
  assert.throws(() => buildLeadEditStatusChange({ currentStatus: 'INTERESTED', selectedStatus: 'ON_HOLD', allowedTransitions: requiresReview, reviewAt: '2026-10-18T10:00', now: new Date('2026-10-19T00:00').getTime() }), /future/);
  assert.deepEqual(buildLeadEditStatusChange({ currentStatus: 'INTERESTED', selectedStatus: 'ON_HOLD', allowedTransitions: requiresReview, reviewAt: '2026-10-20T10:00', now: new Date('2026-10-19T00:00').getTime() }), {
    status: 'ON_HOLD', note: undefined, reviewAt: '2026-10-20T10:00',
  });
});
