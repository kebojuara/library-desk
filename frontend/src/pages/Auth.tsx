import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, errorMessage } from '../api';
import type { Account } from '../api';
import { Brand, ShelfIllustration } from '../components/Brand';
import { Field, InputGroup, Notice } from '../components/Controls';

function Password({ register }: { register: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return <div className="field">
    <label htmlFor={id}>Password</label>
    <InputGroup trailing={
      <button className="button quiet icon-button password-toggle" type="button" aria-controls={id}
        aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>
        {visible ? <EyeSlashIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
      </button>
    }>
      <input id={id} name="password" required maxLength={72} minLength={register ? 12 : undefined}
        aria-describedby={register ? id + '-hint' : undefined}
        type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} />
    </InputGroup>
    {register && <small id={id + '-hint'}>Use at least 12 characters.</small>}
  </div>;
}

export function Auth({ mode, theme, expired, onLogin }: {
  mode: 'login' | 'register'; theme: ReactNode; expired?: boolean; onLogin: (account: Account) => void;
}) {
  return <AuthForm key={mode} mode={mode} theme={theme} expired={expired} onLogin={onLogin} />;
}

function AuthForm({ mode, theme, expired, onLogin }: {
  mode: 'login' | 'register'; theme: ReactNode; expired?: boolean; onLogin: (account: Account) => void;
}) {
  const register = mode === 'register';
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email')).trim();
    const password = String(fields.get('password'));
    const repeatPassword = String(fields.get('repeatPassword') ?? '');
    setError('');
    if (register && repeatPassword !== password) {
      setError('Passwords do not match.');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Use a password of no more than 72 bytes.');
      return;
    }
    setPending(true);
    try {
      if (register) {
        await api.register({ email, password, repeatPassword, name: String(fields.get('name')).trim(),
          dob: String(fields.get('dob')) });
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        await api.login(email, password);
        onLogin(await api.me());
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return <div className="auth-page">
    <div className="auth-left">
    <header className="auth-header"><span className="wordmark" role="img" aria-label="Library Desk"><Brand /></span>{theme}</header>
    <main className="auth-main">
      <div className="auth-form-wrap">
        <h1>{register ? 'Create an account' : 'Sign in'}</h1>
        <p className="auth-subtitle">{register ? 'Create a member account to reserve books.' : 'Access your library workspace.'}</p>
        {!register && location.state?.registered && <Notice>Account created. Sign in with your email.</Notice>}
        {!register && expired && <Notice>Your session ended. Sign in to continue.</Notice>}
        <form className="form-stack" onSubmit={submit}>
          {register && <Field label="Full name" name="name" autoComplete="name" required maxLength={255} />}
          <Field label="Email address" name="email" type="email" autoComplete="username" required maxLength={255} />
          {register && <Field label="Date of birth" name="dob" type="date" autoComplete="bday" required />}
          <Password register={register} />
          {register && <Field label="Repeat password" name="repeatPassword" type="password"
            autoComplete="new-password" required minLength={12} maxLength={72} />}
          {error && <p className="inline-error" role="alert">{error}</p>}
          <button className="button primary" type="submit" disabled={pending}>
            {pending ? 'Submitting…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <nav aria-label="Account access">
          <span>{register ? 'Already a member?' : 'New to Library Desk?'}</span>
          <Link className="button quiet" to={register ? '/login' : '/register'}>{register ? 'Back to sign in' : 'Create a member account'}</Link>
        </nav>
      </div>
    </main>
    <footer>Library Desk 1.0</footer>
    </div>
    <div className="auth-art" aria-hidden="true"><ShelfIllustration /></div>
  </div>;
}
