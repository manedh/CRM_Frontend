const normalizeStatus = (status) => String(status || '').trim().toUpperCase();

export function getLeadEditStatusOptions(currentStatus, allowedTransitions = []) {
  return [...new Set([
    normalizeStatus(currentStatus),
    ...allowedTransitions.map((transition) => normalizeStatus(transition.status)),
  ].filter(Boolean))];
}

export function buildLeadEditStatusChange({ currentStatus, selectedStatus, allowedTransitions = [], reason = '', reviewAt = '', now = Date.now() }) {
  const status = normalizeStatus(selectedStatus);
  if (!status || status === normalizeStatus(currentStatus)) return null;

  const transition = allowedTransitions.find((item) => normalizeStatus(item.status) === status);
  if (!transition) throw new Error('That status transition is no longer allowed. Refresh the lead and try again.');
  if (transition.requiresReason && !String(reason).trim()) throw new Error('A reason is required for this status change.');
  if (transition.requiresReviewDate && (!reviewAt || new Date(reviewAt).getTime() <= now)) {
    throw new Error('Choose a review date in the future for this status change.');
  }

  return {
    status,
    note: String(reason).trim() || undefined,
    reviewAt: transition.requiresReviewDate ? reviewAt : undefined,
  };
}
