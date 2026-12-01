import client, { unwrap, unwrapPage } from './axiosClient';

const normalizeCustomer = (customer) => ({
  ...customer,
  name: customer.name ?? customer.fullName,
});

export const customerApi = {
  list: async (params) => {
    const page = await unwrapPage(client.get('/customers', { params }));
    return { ...page, content: page.content.map(normalizeCustomer) };
  },
  create: (body) => unwrap(client.post('/customers', body)),
  get: (id) => unwrap(client.get('/customers/' + id)).then(normalizeCustomer),
  search: (query) => unwrap(client.get('/customers/search', { params: { query } }))
    .then((items) => items.map(normalizeCustomer)),
  searchForLead: (query) => unwrap(client.get('/customers/lead-search', { params: { query } }))
    .then((items) => items.map(normalizeCustomer)),
  update: (id, body) => unwrap(client.put('/customers/' + id, body)).then(normalizeCustomer),
  archiveExisting: () => unwrap(client.post('/customers/archive-existing', { confirmed: true })),
};
