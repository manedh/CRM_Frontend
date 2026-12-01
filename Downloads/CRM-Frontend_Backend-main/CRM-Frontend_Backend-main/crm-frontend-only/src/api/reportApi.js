import c from './axiosClient';

export const REPORT_TYPES = [
  { id: 'summary', label: 'Operational summary' },
  { id: 'leads', label: 'Leads' },
  { id: 'applications', label: 'Applications' },
  { id: 'employees', label: 'Employees' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'follow-ups', label: 'Follow-ups' },
];

export const reportApi = {
  available: true,
  run: (type, filters) => c.get(`/reports/${encodeURIComponent(type)}`, { params: filters }).then((r) => {
    const root = r.data ?? {};
    const payload = root.columns ? root : root.data ?? root;
    const sourceRows = payload.content ?? payload.data ?? [];
    const columns = (payload.columns || []).map((column) => typeof column === 'string' ? column : column.label);
    const rows = sourceRows.map((row) => Object.fromEntries((payload.columns || []).map((column) => {
      const key = typeof column === 'string' ? column : column.key;
      const label = typeof column === 'string' ? column : column.label;
      return [label, row[key] ?? key.split('.').reduce((value, part) => value?.[part], row) ?? null];
    })));
    return { from: filters?.from, to: filters?.to, rows, columns, summary: payload.summary || { totalRecords: payload.totalElements ?? rows.length, rowsReturned: rows.length } };
  }),
  export: async (type, filters) => {
    const report = await reportApi.run(type, filters);
    const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = [report.columns.map(quote).join(','), ...report.rows.map((row) => report.columns.map((column) => quote(row[column])).join(','))].join('\r\n');
    const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = href;
    link.download = `crm-${type}.csv`;
    link.click();
    URL.revokeObjectURL(href);
  },
};
