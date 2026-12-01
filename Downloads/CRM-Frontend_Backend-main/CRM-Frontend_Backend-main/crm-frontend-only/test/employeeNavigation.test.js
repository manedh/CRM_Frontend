import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPLOYEE_NAV, NAV } from '../src/components/layout/navConfig.js';

const primary = EMPLOYEE_NAV[0].items;
const more = EMPLOYEE_NAV[1];

test('employee navigation has six simple primary tabs and a More section', () => {
  assert.deepEqual(primary.map((item) => item.label), [
    'Home', 'Assigned Leads', 'Work Queue', 'Calls', 'Follow-up Tasks', 'Loan Applications',
  ]);
  assert.equal(more.group, 'More');
  assert.deepEqual(more.items.map((item) => item.label), [
    'Customers', 'Lead History', 'Loan Progress', 'Attendance', 'Notifications',
  ]);
});

test('employee navigation reuses existing routes and only employee-relevant permissions', () => {
  const employeeItems = [...primary, ...more.items];
  const existingRoutes = new Set(NAV.flatMap((group) => group.items.map((item) => item.to)));
  assert.ok(employeeItems.every((item) => existingRoutes.has(item.to)));
  assert.ok(employeeItems.every((item) => item.to !== '/team/employees' && item.to !== '/audit' && item.to !== '/settings'));
  assert.ok(primary.every((item) => item.description));
});
