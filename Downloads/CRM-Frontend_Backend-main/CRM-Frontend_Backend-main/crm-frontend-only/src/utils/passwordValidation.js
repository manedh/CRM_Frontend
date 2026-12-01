export function passwordError(password = '') {
  return password.length < 12 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password)
    || !/[0-9]/.test(password) || !/[^A-Za-z0-9\s]/.test(password) || /\s/.test(password)
    ? 'Use 12–128 characters with uppercase, lowercase, a number and a symbol, without spaces.' : '';
}
