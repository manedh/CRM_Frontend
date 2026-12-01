import client, { unwrap } from './axiosClient';

const asRows = (value) => Array.isArray(value) ? value : value?.content ?? [];

const normalizeEmployee = (employee) => ({
  ...employee,
  id: employee.id ?? employee.employeeId,
  code: employee.employeeCode,
  accountStatus: employee.accountStatus,
  name: employee.fullName ?? employee.name ?? employee.username,
  role: (Array.isArray(employee.roles) ? employee.roles.join(', ') : employee.role) || employee.designation || 'Employee',
  identifier: employee.email || employee.username || '',
  department: employee.departmentName ||
    (employee.departmentId ? 'Department ID ' + employee.departmentId : null),
});

export const employeeApi = {
  update: (id, body) => unwrap(client.put(`/employees/${id}`, body)),
  setStatus: (id, active) => unwrap(client.patch(`/employees/${id}/status`, { active })),
  create: (body) => unwrap(client.post('/employees', body)),

  creationRoles: () => unwrap(client.get('/employees/creation-roles')),
  registrationRoles: () => unwrap(client.get('/employees/registration-roles')),
  registrationRequests: () => unwrap(client.get('/employees/registration-requests')),
  approveRegistration: (userId, role) => unwrap(client.post(`/employees/registration-requests/${userId}/approve`, { role })),
  rejectRegistration: (userId, reason) => unwrap(client.post(`/employees/registration-requests/${userId}/reject`, { reason })),
  // Keep the shared finite client timeout. The page has an explicit status
  // check for timeout/network errors before it allows a manual retry.
  permanentlyDelete: (employeeId) => unwrap(client.delete(`/employees/${employeeId}/permanent`)),
  list: async ({ signal } = {}) => asRows(await unwrap(client.get('/employees', { signal }))).map(normalizeEmployee),

  get: (id) => unwrap(client.get('/employees/' + id)).then(normalizeEmployee),

  options: async () => {
    const response = await unwrap(client.get('/employees/options'));
    const employees = Array.isArray(response) ? response
      : response?.content ?? response?.employees ?? response?.data?.content ?? response?.data?.employees ?? response?.data;
    if (!Array.isArray(employees)) throw new Error('The employee options response was not a list.');
    return employees.map(normalizeEmployee).filter((employee) => employee.id != null && employee.name);
  },

  performance: (id, filters) => unwrap(client.get('/employees/' + id + '/performance', {
    params: filters,
  })),
  performanceList: (filters) => unwrap(client.get('/employees/performance', { params: filters })),
  saveTarget: (id, month, body) => unwrap(client.put('/employees/' + id + '/target', body, { params: { month } }))
};
