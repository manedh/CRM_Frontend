const usernamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{2,99}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])\S{12,128}$/;

export function validateEmployeeRegistration(form) {
  if (!String(form.fullName || '').trim() || String(form.fullName).trim().length > 150) return 'Full name is required (up to 150 characters).';
  const username = String(form.username || '').trim();
  const email = String(form.email || '').trim();
  if (!usernamePattern.test(username)) return 'Username must be 3–100 letters, numbers, dots, underscores or hyphens.';
  if (!emailPattern.test(email) || email.length > 255) return 'Enter a valid email address.';
  if (!passwordPattern.test(form.password || '')) return 'Use 12–128 characters with upper and lowercase letters, a number and a symbol.';
  if (form.password !== form.confirmPassword) return 'Passwords do not match.';
  return '';
}

export function employeeRegistrationPayload(form) {
  return {
    fullName: String(form.fullName || '').trim(),
    username: String(form.username || '').trim(),
    email: String(form.email || '').trim(),
    password: form.password,
  };
}
