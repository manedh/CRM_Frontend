import c, { unwrap } from './axiosClient';

const endpoint = (type) => {
  if (type === 'departments') return '/departments';
  if (type === 'lenders') return '/master/lenders';
  return null;
};

const metaKeys = {
  'loan-products': 'loanProducts',
  'lead-sources': 'sources',
  campaigns: 'campaigns',
};

export const masterDataApi = {
  listAll: (type) => unwrap(c.get(`/master/${type}`)),
  create: (type, body) => unwrap(c.post(`/master/${type}`, body)),
  update: (type, id, body) => unwrap(c.put(`/master/${type}/${id}`, body)),
  list: async (type) => {
    const path = endpoint(type);
    if (path) return unwrap(c.get(path));
    const key = metaKeys[type];
    if (!key) return type === 'call-outcomes' ? [] : unwrap(c.get(`/master/${type}`));
    const meta = await unwrap(c.get('/meta/lead-form'));
    return Array.isArray(meta?.[key]) ? meta[key] : [];
  },
};

export const searchApi = {
  global: async (query) => {
    const [leadResponse, customerResponse] = await Promise.all([
      unwrap(c.get('/leads', { params: { search: query, page: 0, size: 10 } })),
      unwrap(c.get('/customers/search', { params: { query } })),
    ]);
    const leads = Array.isArray(leadResponse) ? leadResponse : leadResponse?.content ?? [];
    const customers = Array.isArray(customerResponse) ? customerResponse : customerResponse?.content ?? [];
    return [
      ...leads.map((lead) => ({ type: 'LEAD', id: lead.id, title: lead.leadNumber, subtitle: [lead.customerName, lead.phone].filter(Boolean).join(' · ') })),
      ...customers.map((customer) => ({ type: 'CUSTOMER', id: customer.id, title: customer.fullName, subtitle: [customer.customerNumber, customer.phone].filter(Boolean).join(' · ') })),
    ];
  },
};
