import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { authApi } from '../../api/authApi';
import { passwordError } from '../../utils/passwordValidation';
import { FormField } from '../common/FormField';
import { PasswordInput } from './PasswordInput';
import { Button } from '../common/Button';

export function ChangePasswordForm() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setError('');
    const invalid = passwordError(values.newPassword);
    if (invalid) return setError(invalid);
    if (values.newPassword !== values.confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await authApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword, confirmPassword: values.confirmPassword });
      await logout();
      navigate('/login', { replace: true, state: { message: 'Password changed successfully. Sign in with your new password.' } });
    } catch (failure) { setError(failure.message || 'Could not change password.'); setBusy(false); }
  }
  return <form className="stack" onSubmit={submit}>
    {Object.entries({ currentPassword: 'Current password', newPassword: 'New password', confirmPassword: 'Confirm new password' }).map(([key, label]) => <FormField key={key} label={label} required><PasswordInput strength={key === 'newPassword'} autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'} required maxLength={128} minLength={key === 'currentPassword' ? 1 : 12} disabled={busy} value={values[key]} onChange={event => setValues({ ...values, [key]: event.target.value })} /></FormField>)}
    <p className="muted">Use 12–128 characters with uppercase, lowercase, a number and a symbol, without spaces. Changing your password signs out all your sessions.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    <Button type="submit" loading={busy}>Change password</Button>
  </form>;
}
