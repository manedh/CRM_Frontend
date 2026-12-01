export function normalizeError(error) {
  const response = error?.response;
  const body = response?.data || error?.body || {};
  const isLoginRequest = error?.config?.url?.endsWith('/auth/login');
  const isRegistrationRequest = error?.config?.url?.endsWith('/auth/register');
  const statusMessage = isLoginRequest && response?.status === 401
    ? 'Invalid username or password.'
    : isLoginRequest && response?.status === 403
      ? 'This account is inactive. Contact your administrator.'
      : isRegistrationRequest && response?.status === 401
        ? 'Registration was not authorized. Please try again or contact your administrator.'
      : response?.status === 401
        ? 'Your session is no longer valid. Please sign in again.'
        : null;
  const message = body.message || body.detail || body.title || statusMessage || (response?.status
    ? `Request failed with HTTP ${response.status}`
    : error?.code === 'ECONNABORTED'
      ? 'The CRM server took too long to respond. Please try again.'
      : !response && error?.message === 'Network Error'
        ? 'Could not reach the CRM server. Check that the backend is running and try again.'
        : error?.message || 'Something went wrong');

  return {
    status: response?.status || error?.status || 0,
    message,
    fieldErrors: body.errors || [],
    requestId: body.requestId || null,
    raw: error,
  };
}
