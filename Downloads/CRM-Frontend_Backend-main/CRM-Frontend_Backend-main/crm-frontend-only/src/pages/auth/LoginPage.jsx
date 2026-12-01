import { useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { AuthLayout } from '../../components/layout/AuthLayout';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { authApi } from '../../api/authApi';
import { PasswordRecoveryForm } from '../../components/auth/PasswordRecoveryForm';
import { employeeRegistrationPayload, validateEmployeeRegistration } from '../../utils/employeeRegistration';

const schema = z.object({
  username: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required')
});

export default function LoginPage() {
  const { t } = useI18n();
  const { login, isAuthenticated } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [formError, setFormError] = useState('');
  const [mode, setMode] = useState('signin');
  const [signup, setSignup] = useState({ fullName: '', username: '', email: '', password: '', confirmPassword: '' });
  const [signupError, setSignupError] = useState('');
  const [signupSuccess, setSignupSuccess] = useState('');
  const [signupSubmitting, setSignupSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(schema)
  });

  if (isAuthenticated) return <Navigate to="/" replace />;

  const submit = handleSubmit(async (v) => {
    try {
      setFormError('');
      await login(v);

      nav(
        loc.state?.from?.pathname || '/',
        { replace: true }
      );
    } catch (e) {
      setFormError(e.message || 'Login failed');
    }
  });

  const submitSignup = async (event) => {
    event.preventDefault();
    setSignupError('');
    setSignupSuccess('');
    const validationError = validateEmployeeRegistration(signup);
    if (validationError) return setSignupError(validationError);
    setSignupSubmitting(true);
    try {
      await authApi.register(employeeRegistrationPayload(signup));
      setSignupSuccess('Registration submitted successfully. Please wait for admin approval.');
      setSignup({ fullName: '', username: '', email: '', password: '', confirmPassword: '' });
    } catch (error) {
      setSignupError(error.message || 'Registration could not be submitted.');
    } finally {
      setSignupSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      {loc.pathname === '/forgot-password' ? <PasswordRecoveryForm onBack={() => nav('/login', { replace: true })} /> : <>
      <div role="tablist" aria-label="Account access" className="row" style={{ gap: 8, marginBottom: 20 }}>
        <Button type="button" variant={mode === 'signin' ? 'primary' : 'secondary'} role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')}>Sign In</Button>
        <Button type="button" variant={mode === 'signup' ? 'primary' : 'secondary'} role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>Sign Up</Button>
      </div>

      {mode === 'signin' ? <>
      <h2 style={{ fontSize: 22 }}>{t('Sign in')}</h2>
      {loc.state?.message && <p role="status">{loc.state.message}</p>}

      <p className="muted" style={{ marginTop: 6 }}>
        {t('Use your company credentials.')}
      </p>

      <form
        className="stack"
        style={{ marginTop: 24 }}
        onSubmit={submit}
      >
        <FormField
          label="Username or Email"
          error={errors.username}
        >
          <Input
            type="text"
            placeholder="Enter username or email"
            {...register('username')}
          />
        </FormField>

        <FormField
          label="Password"
          error={errors.password}
        >
          <Input
            type="password"
            {...register('password')}
          />
        </FormField>

        {formError && (
          <div
            className="badge tone-danger"
            style={{
              height: 'auto',
              padding: 8
            }}
          >
            {t(formError)}
          </div>
        )}

        <Button
          type="submit"
          loading={isSubmitting}
        >
          Sign in
        </Button>
      </form>
      <Button type="button" variant="secondary" onClick={() => nav('/forgot-password')}>Forgot password?</Button>

      </> : <>
        <h2 style={{ fontSize: 22 }}>{t('Create employee account')}</h2>
        <p className="muted" style={{ marginTop: 6 }}>{t('Your account will be available after administrator approval.')}</p>
        <form className="stack" style={{ marginTop: 24 }} onSubmit={submitSignup}>
          <FormField label="Full name" required><Input autoComplete="name" required maxLength={150} value={signup.fullName} onChange={(event) => setSignup({ ...signup, fullName: event.target.value })} /></FormField>
          <FormField label="Username" required><Input autoComplete="username" minLength={3} maxLength={100} pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,99}" required value={signup.username} onChange={(event) => setSignup({ ...signup, username: event.target.value })} /></FormField>
          <FormField label="Email" required><Input type="email" autoComplete="email" maxLength={255} required value={signup.email} onChange={(event) => setSignup({ ...signup, email: event.target.value })} /></FormField>
          <FormField label="Password" required>
            <Input type="password" autoComplete="new-password" minLength={12} required value={signup.password} onChange={(event) => setSignup({ ...signup, password: event.target.value })} />
            <span className="cell-sub">12–128 characters, including upper and lowercase letters, a number and a symbol.</span>
          </FormField>
          <FormField label="Confirm password" required><Input type="password" autoComplete="new-password" required value={signup.confirmPassword} onChange={(event) => setSignup({ ...signup, confirmPassword: event.target.value })} /></FormField>
          {signupError && <div className="badge tone-danger" role="alert" style={{ height: 'auto', padding: 8 }}>{signupError}</div>}
          {signupSuccess && <div className="badge tone-success" role="status" style={{ height: 'auto', padding: 8 }}>{signupSuccess}</div>}
          <Button type="submit" loading={signupSubmitting}>Submit registration</Button>
        </form>
      </>}
      </>}
    </AuthLayout>
  );
}
