import client, { unwrap, unwrapPage } from './axiosClient';

const normalizeFollowUp = (item) => ({
  ...item,
  dueAt: item.dueAt ?? item.scheduledAt,
  assigneeId: item.assigneeId ?? item.employeeId,
  note: item.note ?? item.notes,
  completionNote: item.completionNote ?? item.outcome ?? item.notes,
});

export const followUpApi = {
  team: (filters) => unwrapPage(client.get('/follow-ups/team', { params: filters }))
    .then((page) => ({ ...page, content: page.content.map(normalizeFollowUp) })),
  my: (filters) =>
    unwrapPage(client.get('/follow-ups/my', { params: filters }))
      .then((page) => ({ ...page, content: page.content.map(normalizeFollowUp) })),
  listForLead: (id) =>
    unwrap(client.get('/leads/' + id + '/follow-ups'))
      .then((items) => items.map(normalizeFollowUp)),
  create: (body) =>
    unwrap(client.post('/leads/' + body.leadId + '/follow-ups', {
      employeeId: body.assigneeId,
      followUpType: 'CALL_BACK',
      scheduledAt: body.dueAt,
      status: 'PENDING',
      notes: body.note,
    })).then(normalizeFollowUp),
  update: (id, body) =>
    unwrap(client.patch(`/leads/follow-ups/${id}`, {
      employeeId: body.assigneeId,
      followUpType: body.followUpType ?? 'CALL_BACK',
      scheduledAt: body.dueAt,
      status: body.status ?? 'PENDING',
      notes: body.note,
      priority: body.priority,
    })).then(normalizeFollowUp),
  cancel: (id) => unwrap(client.post(`/leads/follow-ups/${id}/cancel`)).then(normalizeFollowUp),
  complete: (id, body) =>
    unwrap(client.put('/leads/follow-ups/' + id + '/complete', body)),
};
