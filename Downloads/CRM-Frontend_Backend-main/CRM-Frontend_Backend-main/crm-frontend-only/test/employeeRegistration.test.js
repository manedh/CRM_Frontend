import test from 'node:test';
import assert from 'node:assert/strict';
import { employeeRegistrationPayload, validateEmployeeRegistration } from '../src/utils/employeeRegistration.js';

const validForm = {
  fullName: ' New Employee ',
  username: '  new.employee ',
  email: ' new@example.com ',
  password: 'VeryStrongPass123!',
  confirmPassword: 'VeryStrongPass123!',
};

test('public registration validates required identity and password fields', () => {
  assert.equal(validateEmployeeRegistration(validForm), '');
  assert.match(validateEmployeeRegistration({ ...validForm, username: 'ab' }), /Username/);
  assert.match(validateEmployeeRegistration({ ...validForm, email: 'invalid' }), /email/);
  assert.match(validateEmployeeRegistration({ ...validForm, password: 'short' }), /12–128/);
  assert.match(validateEmployeeRegistration({ ...validForm, confirmPassword: 'different' }), /do not match/);
});

test('registration request contains only normalized public fields and cannot assign a role', () => {
  assert.deepEqual(employeeRegistrationPayload({ ...validForm, role: 'SUPER_ADMIN' }), {
    fullName: 'New Employee',
    username: 'new.employee',
    email: 'new@example.com',
    password: 'VeryStrongPass123!',
  });
});
