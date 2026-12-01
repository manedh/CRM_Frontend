import test from 'node:test';
import assert from 'node:assert/strict';
import { publicRegistrationRequestConfig, shouldAttachAccessToken, shouldExpireSession } from '../src/utils/authRequestPolicy.js';
import { normalizeError } from '../src/services/errorService.js';

test('public registration can omit a stale stored access token', () => {
  assert.equal(shouldAttachAccessToken(publicRegistrationRequestConfig), false);
  assert.equal(shouldAttachAccessToken({}), true);
});

test('registration 401 does not expire an existing protected session', () => {
  const error = { response: { status: 401 }, config: { url: '/auth/register' } };
  assert.equal(shouldExpireSession(error), false);
  assert.match(normalizeError(error).message, /Registration was not authorized/);
});

test('401 from a protected endpoint still expires the session', () => {
  const error = { response: { status: 401 }, config: { url: '/customers' } };
  assert.equal(shouldExpireSession(error), true);
  assert.match(normalizeError(error).message, /session is no longer valid/i);
});

test('backend registration messages take precedence over generic status text', () => {
  const error = {
    response: { status: 409, data: { message: 'Username is already registered' } },
    config: { url: '/auth/register' },
  };
  assert.equal(normalizeError(error).message, 'Username is already registered');
});
