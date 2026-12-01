import c, { unwrap, unwrapPage } from './axiosClient';

const normalizeCall = (call) => ({
  ...call,
  lead: call.lead ?? {
    id: call.leadId,
    leadNumber: call.leadNumber,
    customerName: call.customerName,
  },
  employee: call.employeeId
    ? { id: call.employeeId, name: call.employeeName ?? `Employee #${call.employeeId}` }
    : (call.employee ?? null),
  employeeName: call.employeeName ?? (call.employeeId ? `Employee #${call.employeeId}` : null),
  durationSec: call.durationSeconds ?? call.durationSec,
});

export const callApi = {
  list: (filters) => unwrapPage(c.get('/calls', { params: filters }))
    .then((page) => ({ ...page, content: page.content.map(normalizeCall) })),
  // The live backend only creates calls in a lead context.
  create: ({ leadId, ...body }) => unwrap(c.post(`/leads/${leadId}/calls`, body)),
};

