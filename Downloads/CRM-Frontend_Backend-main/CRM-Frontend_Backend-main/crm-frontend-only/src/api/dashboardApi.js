import c from './axiosClient';
const data = (response) => response.data?.data ?? response.data;

export const dashboardApi = {
  forRole: (role, filters) => {
    const path = { SUPER_ADMIN: 'super-admin', ADMIN: 'admin', TEAM_LEADER: 'team-leader', EMPLOYEE: 'employee', QA_AUDITOR: 'qa-auditor' }[role];
    if (!path) return Promise.reject(new Error('Dashboard role is unavailable.'));
    return c.get(`/roles/${path}/dashboard`, { params: filters }).then(data).then(result => result.dashboard);
  },
  admin: (f) =>
    c.get('/dashboard/admin', { params: f }).then(data),

  team: (f) =>
    c.get('/dashboard/team', { params: f }).then(data),

  employee: (f) =>
    c.get('/dashboard/employee', { params: f }).then(data),

  workload: () =>
    c.get('/dashboard/team/workload').then(data),

  activity: () =>
    c.get('/dashboard/team/activity').then(data),

  sla: () =>
    c.get('/dashboard/team/sla').then(data)
};
