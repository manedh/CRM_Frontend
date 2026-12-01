
import c, { unwrap, unwrapPage } from './axiosClient';
import { buildQueryParams } from '../utils/buildQueryParams';

const normalizeLead = (lead) => ({
  ...lead,
  loanProductId: lead.loanProductId ?? lead.productId ?? lead.product?.id,
  sourceId: lead.sourceId ?? lead.source?.id,
  campaignId: lead.campaignId ?? lead.campaign?.id,
  owner: lead.owner ?? (lead.currentOwnerId
    ? { id: lead.currentOwnerId, name: lead.ownerName }
    : null),
  product: lead.product ?? (lead.loanProductId
    ? { id: lead.loanProductId, name: lead.productName }
    : null),
  source: lead.source ?? (lead.sourceId
    ? { id: lead.sourceId, name: lead.sourceName }
    : null),
  campaign: lead.campaign ?? (lead.campaignId
    ? { id: lead.campaignId, name: lead.campaignName }
    : null),
});
const responseData = (response) => response.data?.data ?? response.data;

export const leadApi = {
  // Lead form master data
  formMeta: () =>
    c.get('/meta/lead-form').then((r) => r.data?.data ?? r.data),

  // Duplicate check
  checkDuplicate: ({ phone, email }) =>
    unwrap(
      c.get('/leads/check-duplicate', {
        params: { phone, email },
      })
    ).then((result) => ({
      ...result,
      match: result?.match ? normalizeLead(result.match) : null,
    })),

  // Lead list
  list: (f) =>
    c.get('/leads', {
      params: buildQueryParams(f),
    }).then((r) => {
      const page = r.data?.data ?? r.data;
      return Array.isArray(page) ? page.map(normalizeLead) : { ...page, content: (page.content || []).map(normalizeLead) };
    }),

  // Create lead
  create: (b) =>
    c.post('/leads', b).then((r) => normalizeLead(r.data?.data ?? r.data)),

  update: (id, body) =>
    c.put(`/leads/${id}`, body).then((r) => normalizeLead(responseData(r))),

  delete: (id) => unwrap(c.delete(`/leads/${id}`)),
  deleteMany: (ids) => unwrap(c.post('/leads/bulk-delete', { leadIds: ids })),
  permanentlyDelete: (id) => unwrap(c.delete(`/leads/${id}/permanent`)),
  permanentlyDeleteMany: (selection) => unwrap(c.post(
    '/leads/bulk-permanent-delete',
    Array.isArray(selection) ? { leadIds: selection } : selection,
    { timeout: 0 }
  )),
  archived: (filters) => unwrap(c.get('/leads/archived', { params: buildQueryParams(filters) })),
  restore: (id) => unwrap(c.put(`/leads/${id}/restore`)),

  customFieldDefinitions: () => unwrap(c.get('/leads/custom-fields')),
  createCustomFieldDefinition: (body) => unwrap(c.post('/leads/custom-fields', body)),
  customFieldValues: (id) => unwrap(c.get(`/leads/${id}/custom-fields`)),
  saveCustomFieldValues: (id, values) => unwrap(c.put(`/leads/${id}/custom-fields`, values)),

  importCommit: (rows) =>
    unwrap(c.post('/leads/import', { rows })),

  // Get single lead
  get: (id) =>
    c.get(`/leads/${id}`).then((r) => normalizeLead(responseData(r))),

  // Assign lead
  // Pass the employee ID as the second argument.
  assign: (id, employeeId) =>
    c.put(`/leads/${id}/assign`, {
      toEmployeeId: Number(employeeId),
    }).then(responseData),

  // Reassign lead
  reassign: (id, b) =>
    unwrap(
      c.put(`/leads/${id}/assign`, {
        toEmployeeId: Number(b.employeeId),
        reason: b.reason,
      })
    ),

  // Change lead status
  changeStatus: (id, b) =>
    c.put(`/leads/${id}/status`, {
      status: b.status,
      reason: b.reason || b.note || (b.reasonId ? `Reason #${b.reasonId}` : undefined),
      note: b.note || undefined,
      reviewAt: b.reviewAt || undefined,
    }).then((r) => normalizeLead(responseData(r))),

  // Lead timeline
  timeline: (id) =>
    unwrap(
      c.get(`/leads/${id}/history`)
    ),

  closedHistory: (filters) =>
    unwrapPage(c.get('/leads/history/closed', {
      params: buildQueryParams(filters),
    })).then((page) => ({
      ...page,
      content: page.content.map(normalizeLead),
    })),

  // Lead assignments
  assignments: (id) =>
    unwrap(
      c.get(`/leads/${id}/assignments`)
    ),

  // Lead status history
  statusHistory: (id) =>
    unwrap(
      c.get(`/leads/${id}/status-history`)
    ),

  // Lead calls
  calls: (id) =>
    unwrap(
      c.get(`/leads/${id}/calls`)
    ),

  // Work queue
  workQueue: (f) =>
    unwrapPage(
      c.get('/leads/work-queue', {
        params: buildQueryParams(f),
      })
    ).then((page) => ({
      ...page,
      content: page.content.map((lead) => ({
        ...lead,
        nextAction: lead.nextActionAt ? 'Scheduled action' : 'No action scheduled',
      })),
    })),

  // Duplicate leads
  duplicates: (f) =>
    unwrapPage(
      c.get('/leads/duplicates', {
        params: buildQueryParams(f),
      })
    ).then((page) => ({
      ...page,
      content: page.content.map((group) => ({
        ...group,
        leads: (group.leads || []).map(normalizeLead),
      })),
    })),

  // Export the rows currently loaded by the authorized lead list request. This backend has no export endpoint.
  export: (rows = []) => {
    const columns = ["leadNumber", "customerName", "phone", "email", "status", "priority", "ownerName", "createdAt"];
    const quote = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const csv = [columns.join(","), ...rows.map((row) => columns.map((key) => quote(key === "ownerName" ? row.owner?.name ?? row.ownerName : row[key])).join(","))].join('\r\n');
    const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = href; link.download = "leads-current-page.csv"; link.click(); URL.revokeObjectURL(href);
  },
};




