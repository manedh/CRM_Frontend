import c from './axiosClient';

const asList = (value) => Array.isArray(value) ? value : value?.content ?? (Array.isArray(value?.data) ? value.data : value?.data?.content) ?? [];
const dateKey = (value) => value ? String(value).slice(0, 10) : '';
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const presence = (lastActivity, loggedOut) => {
  if (loggedOut || !lastActivity) return 'OFFLINE';
  const minutes = (Date.now() - new Date(lastActivity).getTime()) / 60000;
  if (minutes <= 2) return 'ONLINE';
  if (minutes <= 15) return 'IDLE';
  return 'OFFLINE';
};
const summarize = (sessions) => {
  const grouped = new Map();
  sessions.forEach((session) => {
    const date = dateKey(session.loginAt);
    if (!date) return;
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date).push(session);
  });
  return [...grouped.entries()].map(([date, rows]) => {
    const ordered = rows.slice().sort((a, b) => String(a.loginAt).localeCompare(String(b.loginAt)));
    const latest = ordered[ordered.length - 1];
    const activities = rows.map((row) => row.lastActivityAt).filter(Boolean).sort();
    const logouts = rows.map((row) => row.logoutAt).filter(Boolean).sort();
    const lastActivity = activities[activities.length - 1] || null;
    const lastLogout = logouts[logouts.length - 1] || null;
    return {
      date, firstLogin: ordered[0].loginAt, lastLogout,
      totalActiveMinutes: rows.reduce((total, row) => total + Number(row.activeMinutes || 0), 0),
      sessionCount: rows.length, lastActivity,
      status: presence(lastActivity, Boolean(latest?.logoutAt)), presentToday: rows.some((session) => dateKey(session.loginAt) === todayKey()),
    };
  }).sort((a, b) => b.date.localeCompare(a.date));
};
const fetchTeamRows = async (filters = {}) => {
  const [attendanceResponse, employeeResponse, departmentResponse] = await Promise.all([
    c.get('/attendance/team'), c.get('/employees'), c.get('/departments'),
  ]);
  const employees = asList(employeeResponse.data);
  const departments = asList(departmentResponse.data);
  const employeeByUser = new Map(employees.map((employee) => [String(employee.userId ?? employee.id), employee]));
  const departmentById = new Map(departments.map((department) => [String(department.id), department]));
  const sessions = asList(attendanceResponse.data).filter((session) => {
    const day = dateKey(session.loginAt);
    return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  });
  const grouped = new Map();
  sessions.forEach((session) => {
    const key = String(session.userId);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(session);
  });
  employees.forEach((employee) => {
    const key = String(employee.userId ?? employee.id);
    if (!grouped.has(key)) grouped.set(key, []);
  });
  let rows = [...grouped.entries()].map(([userId, userSessions]) => {
    const employee = employeeByUser.get(userId);
    const ordered = userSessions.slice().sort((a, b) => String(a.loginAt).localeCompare(String(b.loginAt)));
    const latest = ordered[ordered.length - 1];
    const activities = userSessions.map((row) => row.lastActivityAt).filter(Boolean).sort();
    const logouts = userSessions.map((row) => row.logoutAt).filter(Boolean).sort();
    const department = employee?.department ?? departmentById.get(String(employee?.departmentId));
    const lastActivity = activities[activities.length - 1] || null;
    return {
      id: employee?.id ?? 'user-' + userId,
      employee: { id: employee?.id ?? null, name: employee?.fullName ?? 'User #' + userId },
      role: employee?.roles?.join(', ') ?? employee?.role ?? employee?.designation ?? '', department: department?.name ?? (employee?.departmentId ? 'Department #' + employee.departmentId : null),
      status: presence(lastActivity, Boolean(latest?.logoutAt)), presentToday: userSessions.some((session) => dateKey(session.loginAt) === todayKey()),
      firstLogin: ordered[0]?.loginAt ?? null, lastLogout: logouts[logouts.length - 1] || null,
      totalActiveMinutes: userSessions.reduce((total, row) => total + Number(row.activeMinutes || 0), 0),
      lastActivity,
    };
  });
  if (filters.employee) rows = rows.filter((row) => String(row.employee.id) === String(filters.employee));
  if (filters.department) rows = rows.filter((row) => row.department === filters.department);
  if (filters.status) rows = rows.filter((row) => row.status === filters.status);
  if (filters.presentOnly === 'true' || filters.presentOnly === true) rows = rows.filter((row) => Boolean(row.presentToday));
  if (filters.search) {
    const query = String(filters.search).trim().toLowerCase();
    rows = rows.filter((row) => (row.employee.name + ' ' + (row.department || '')).toLowerCase().includes(query));
  }
  const parts = String(filters.sort || 'lastActivity,desc').split(',');
  const sortKey = parts[0];
  const ascending = parts[1] === 'asc';
  rows.sort((a, b) => {
    const left = sortKey === 'employee.name' ? a.employee.name : a[sortKey];
    const right = sortKey === 'employee.name' ? b.employee.name : b[sortKey];
    const result = String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true });
    return ascending ? result : -result;
  });
  return rows;
};
const exportCsv = (rows) => {
  const columns = ['employee', 'department', 'status', 'firstLogin', 'lastLogout', 'totalActiveMinutes', 'lastActivity'];
  const cell = (row, key) => key === 'employee' ? row.employee.name : row[key] ?? '';
  const quote = (value) => '"' + String(value).replaceAll('"', '""') + '"';
  const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(cell(row, key))).join(','))].join('\r\n');
  const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = href; link.download = 'team-attendance.csv'; link.click();
  URL.revokeObjectURL(href);
};

export const attendanceApi = {
  my: async (filters = {}) => {
    const response = await c.get('/attendance/my');
    const payload = response.data?.data ?? response.data;
    if (payload?.today && Array.isArray(payload.history)) return payload;
    const sessions = asList(payload);
    const days = Math.max(Number(filters.days || 30), 1);
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - days + 1);
    const cutoffKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(cutoff);
    const recent = sessions.filter((session) => dateKey(session.loginAt) >= cutoffKey);
    const history = summarize(recent);
    const today = history.find((row) => row.date === todayKey()) || {
      date: todayKey(), firstLogin: null, lastLogout: null, totalActiveMinutes: 0,
      sessionCount: 0, lastActivity: null, status: 'OFFLINE',
    };
    return { today, history };
  },
  team: async (filters = {}) => {
    const rows = await fetchTeamRows(filters);
    const page = Math.max(Number(filters.page || 0), 0);
    const size = Math.max(Number(filters.size || 25), 1);
    return { content: rows.slice(page * size, (page + 1) * size), page, size,
      totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
  },
  summary: () => c.get('/attendance/summary').then((response) => response.data?.data ?? response.data),
  heartbeat: () => c.post('/attendance/heartbeat').then((response) => response.data),
  exportTeam: async (filters = {}) => exportCsv(await fetchTeamRows(filters)),
};


