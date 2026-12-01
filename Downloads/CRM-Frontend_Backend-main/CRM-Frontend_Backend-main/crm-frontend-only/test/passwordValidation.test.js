import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordError } from '../src/utils/passwordValidation.js';
import { shouldExpireSession } from '../src/utils/authRequestPolicy.js';
test('password changes enforce strength and recovery failures do not expire another session', () => {
  assert.equal(passwordError('ChangedPassword@1234'), '');
  for (const value of ['short', 'alllowercase123!', 'ONLYUPPERCASE123!', 'NoNumbersHere!', 'NoSymbolsHere123', 'Has Spaces123!']) assert.ok(passwordError(value));
  for (const path of ['forgot-password', 'resend-reset-otp', 'verify-reset-otp', 'reset-password']) assert.equal(shouldExpireSession({ response: { status: 401 }, config: { url: '/auth/' + path } }), false);
});
