const isAuthRoute = (url = '') => /(?:^|\/)auth\/(?:login|logout|register|forgot-password|resend-reset-otp|verify-reset-otp|reset-password)(?:$|[?#])/i.test(url);

export const publicRegistrationRequestConfig = Object.freeze({ _skipAccessToken: true });

export const shouldAttachAccessToken = (config = {}) => !config._skipAccessToken;

export const shouldExpireSession = (error = {}) => {
  const original = error.config || {};
  return error.response?.status === 401
    && !original._retry
    && !original._skipAuthRetry
    && !isAuthRoute(original.url);
};
