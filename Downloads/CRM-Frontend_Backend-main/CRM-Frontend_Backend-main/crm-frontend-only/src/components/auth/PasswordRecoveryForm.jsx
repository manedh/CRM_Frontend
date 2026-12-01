import { useEffect, useState } from 'react';
import { authApi } from '../../api/authApi';
import { passwordError } from '../../utils/passwordValidation';
import { FormField } from '../common/FormField';
import { Input } from '../common/Input';
import { PasswordInput } from './PasswordInput';
import { Button } from '../common/Button';

export function PasswordRecoveryForm({ onBack }) {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [expiresAt, setExpiresAt] = useState(0);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (expiresAt && now >= expiresAt && step === 'password') {
      setResetToken(''); setPassword(''); setConfirmation(''); setStep('email');
      setError('Your reset authorization expired. Request a new code.');
    }
  }, [now, expiresAt, step]);
  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  async function send(resending = false) {
    const result = await (resending ? authApi.resendResetOtp(email.trim()) : authApi.requestPasswordReset(email.trim()));
    setStep('otp'); setOtp(''); setMessage(result.message); setResendAt(Date.now() + 60000);
  }
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (step === 'email') await send();
      else if (step === 'otp') {
        const result = await authApi.verifyResetOtp(email.trim(), otp);
        setOtp(''); setExpiresAt(Date.now() + result.expiresIn * 1000); setResetToken(result.resetToken); setStep('password'); setMessage('Code verified. Choose your new password within 5 minutes.');
      } else {
        const invalid = passwordError(password);
        if (invalid) throw new Error(invalid);
        if (password !== confirmation) throw new Error('Passwords do not match.');
        await authApi.resetPassword({ email: email.trim(), resetToken, newPassword: password, confirmPassword: confirmation });
        setResetToken(''); setPassword(''); setConfirmation(''); setStep('done'); setMessage('Password reset successfully. Sign in with your new password.');
      }
    } catch (failure) { setError(failure.message || 'Could not complete password recovery.'); }
    finally { setBusy(false); }
  }
  async function resend() {
    if (Date.now() < resendAt) { setError('Wait 60 seconds before requesting another code.'); return; }
    setBusy(true); setError('');
    try { await send(true); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  return <div className="stack">
    <h2>Reset password</h2>
    {message && <p role="status">{message}</p>}
    {step !== 'done' && <form className="stack" onSubmit={submit}>
      <FormField label="Registered email" required><Input type="email" autoComplete="email" required maxLength={255} value={email} disabled={busy || step !== 'email'} onChange={event => setEmail(event.target.value)} /></FormField>
      {step === 'otp' && <FormField label="Email OTP" required><Input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required disabled={busy} value={otp} onChange={event => setOtp(event.target.value)} /><span className="cell-sub">Enter the 6-digit code from your email. It expires in 5 minutes.</span></FormField>}
      {step === 'password' && <>
        <FormField label="New password" required><PasswordInput strength={true} autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} value={password} onChange={event => setPassword(event.target.value)} /></FormField>
        <p className="cell-sub">12–128 characters with uppercase, lowercase, a number and a symbol, without spaces.</p>
        <FormField label="Confirm new password" required><PasswordInput autoComplete="new-password" required maxLength={128} disabled={busy} value={confirmation} onChange={event => setConfirmation(event.target.value)} /></FormField>
      </>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <Button type="submit" loading={busy}>{step === 'email' ? 'Send OTP' : step === 'otp' ? 'Verify OTP' : 'Reset password'}</Button>
      {step === 'otp' && <Button type="button" variant="secondary" disabled={busy || remaining > 0} onClick={resend}>{remaining > 0 ? `Resend in ${remaining}s` : 'Resend OTP'}</Button>}
      {step !== 'email' && <Button type="button" variant="secondary" disabled={busy} onClick={() => { setStep('email'); setResetToken(''); setOtp(''); setPassword(''); setConfirmation(''); setError(''); setMessage(''); }}>Start again</Button>}
    </form>}
    <Button type="button" variant="secondary" disabled={busy} onClick={onBack}>Back to sign in</Button>
  </div>;
}
