import client, { unwrap, unwrapPage } from './axiosClient';

export const applicationApi = {
  list: (filters = {}) => filters.page != null || filters.size != null
    ? unwrapPage(client.get('/applications/page', { params: filters }))
    : unwrap(client.get('/applications', { params: filters })),
  create: (body) => unwrap(client.post('/applications', body)),
  get: (id) => unwrap(client.get('/applications/' + id)),
  changeStatus: (id, body) => unwrap(client.patch('/applications/' + id + '/status', body)),
  history: (id) => unwrap(client.get('/applications/' + id + '/history')),
};
