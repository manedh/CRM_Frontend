import c from './axiosClient';
import { publicRegistrationRequestConfig } from '../utils/authRequestPolicy';

const normalizeResponse = (response) => response?.data?.data ?? response?.data ?? null;

export const authApi = {
  login: (body) => c.post('/auth/login', { email: body.email || body.username, password: body.password }).then((response) => normalizeResponse(response)),
  register: (body) => c.post('/auth/register', body, publicRegistrationRequestConfig).then((response) => normalizeResponse(response)),
  logout: () => c.post('/auth/logout', undefined, { _skipAuthRetry: true }),
  me: () => c.get('/auth/me').then((response) => normalizeResponse(response)),
  updateProfile: (body) => c.put('/auth/profile', body).then(normalizeResponse),
  changePassword: (body) => c.put('/auth/password', body).then(normalizeResponse),
  requestPasswordReset: (email) => c.post('/auth/forgot-password', { email }, publicRegistrationRequestConfig).then(normalizeResponse),
  resendResetOtp: (email) => c.post('/auth/resend-reset-otp', { email }, publicRegistrationRequestConfig).then(normalizeResponse),
  verifyResetOtp: (email, otp) => c.post('/auth/verify-reset-otp', { email, otp }, publicRegistrationRequestConfig).then(normalizeResponse),
  resetPassword: (body) => c.post('/auth/reset-password', body, publicRegistrationRequestConfig).then(normalizeResponse),
};
