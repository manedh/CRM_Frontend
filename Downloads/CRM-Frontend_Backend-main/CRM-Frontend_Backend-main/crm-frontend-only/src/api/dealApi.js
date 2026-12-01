import c, { unwrap, unwrapPage } from './axiosClient';

export const dealApi = {
  available: true,
  list: (filters = {}) => unwrapPage(c.get('/deals', { params: filters })),
  create: (body) => unwrap(c.post('/deals', body)),
  get: (id) => unwrap(c.get(`/deals/${id}`)),
};
