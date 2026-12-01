import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeEmployeeWorkload } from '../src/utils/mergeEmployeeWorkload.js';

test('employee identities remain visible while workload is pending or unavailable', () => {
  const employees = [{ id: 7, name: 'Employee', role: 'EMPLOYEE', active: true }];
  const rows = mergeEmployeeWorkload(employees);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Employee');
  assert.equal(rows[0].assignedLeads, null);
  assert.equal(rows[0].callsToday, null);
  assert.deepEqual(employees, [{ id: 7, name: 'Employee', role: 'EMPLOYEE', active: true }]);
});

test('workload joins numeric/string IDs, preserves zero counts, and cannot overwrite identity', () => {
  const employees = [{ id: 7, name: 'Employee', role: 'EMPLOYEE' }, { id: 8, name: 'Inactive' }];
  const rows = mergeEmployeeWorkload(employees, [{ employee: { id: '7' }, id: 99, role: 'ADMIN', assignedLeads: 4, callsToday: 0 }]);
  assert.equal(rows[0].id, 7);
  assert.equal(rows[0].role, 'EMPLOYEE');
  assert.equal(rows[0].assignedLeads, 4);
  assert.equal(rows[0].callsToday, 0);
  assert.equal(rows[1].assignedLeads, null);
});
