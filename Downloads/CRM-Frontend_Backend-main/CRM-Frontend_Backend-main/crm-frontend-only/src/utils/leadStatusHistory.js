export const toLeadStatusHistoryTableRow = (event) => ({
  ...event,
  from: event.fromStatus ?? event.from ?? null,
  to: event.toStatus ?? event.to ?? null,
  byName: event.changedByName ?? event.byName ?? event.by?.name ?? null,
  reason: event.reason ?? null,
});

export const leadStatusHistoryCellValue = (value) =>
  value === null || value === undefined || value === '' ? '—' : value;
