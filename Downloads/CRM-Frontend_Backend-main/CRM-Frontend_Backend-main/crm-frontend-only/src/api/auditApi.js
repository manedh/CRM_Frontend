import c, { unwrap, unwrapPage } from './axiosClient';

export const auditApi = {
  available: true,
  list: (filters) => unwrapPage(c.get('/audit', { params: filters })),
  detail: (id) => unwrap(c.get(`/audit/${encodeURIComponent(id)}`)),
};


