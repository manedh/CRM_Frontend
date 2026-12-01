const metricKeys = ['assignedLeads', 'dueToday', 'overdue', 'slaBreached', 'callsToday'];

// Workload is optional: it must never replace employee identity or access fields.
export function mergeEmployeeWorkload(employees = [], workload = []) {
  const byEmployee = new Map(workload.map(row => [String(row.employee?.id), row]));
  return employees.map(employee => {
    const metrics = byEmployee.get(String(employee.id));
    return { ...employee, ...Object.fromEntries(metricKeys.map(key => [key, metrics?.[key] ?? null])) };
  });
}
