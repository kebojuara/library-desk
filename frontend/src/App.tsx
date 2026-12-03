import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { api, ApiError, errorMessage, SESSION_EXPIRED } from './api';
import type { Account } from './api';
import { Loading, RequestError } from './components/Controls';
import { Shell, ThemeButton } from './components/Shell';
import { Auth } from './pages/Auth';
import { Catalog } from './pages/Catalog';
import { Overview } from './pages/Overview';
import { Reservations } from './pages/Reservations';

type Session =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'signed-out'; expired?: boolean }
  | { kind: 'signed-in'; account: Account };

const titles: Record<string, string> = {
  '/': 'Library overview',
  '/catalog': 'Book catalog',
  '/reservations': 'Reservations',
  '/login': 'Sign in',
  '/register': 'Create an account',
};

export function App() {
  const location = useLocation();
  const [session, setSession] = useState<Session>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [dark, setDark] = useState(() => localStorage.getItem('lms-theme') === 'dark');

  useEffect(() => {
    document.title = `${titles[location.pathname] ?? 'Page unavailable'} | Library Desk`;
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('lms-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const controller = new AbortController();
    const expire = () => setSession({ kind: 'signed-out', expired: true });
    window.addEventListener(SESSION_EXPIRED, expire);
    api.session(controller.signal).then(account => {
      if (!controller.signal.aborted) setSession(account ? { kind: 'signed-in', account } : { kind: 'signed-out' });
    }).catch(error => {
      if (controller.signal.aborted) return;
      setSession(error instanceof ApiError && error.status === 401
        ? { kind: 'signed-out' } : { kind: 'error', message: errorMessage(error) });
    });
    return () => {
      controller.abort();
      window.removeEventListener(SESSION_EXPIRED, expire);
    };
  }, [retry]);

  async function logout() {
    setSigningOut(true);
    setLogoutError('');
    try {
      await api.logout();
      setSession({ kind: 'signed-out' });
    } catch (error) {
      setLogoutError(errorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  const theme = <ThemeButton dark={dark} toggle={() => setDark(value => !value)} />;
  if (session.kind === 'loading') return <main><Loading>Checking your library session…</Loading></main>;
  if (session.kind === 'error') return <main><RequestError message={session.message} retry={() => {
    setSession({ kind: 'loading' });
    setRetry(value => value + 1);
  }} /></main>;
  if (session.kind === 'signed-out') {
    return <Routes>
      <Route path="/login" element={<Auth mode="login" theme={theme} expired={session.expired}
        onLogin={account => setSession({ kind: 'signed-in', account })} />} />
      <Route path="/register" element={<Auth mode="register" theme={theme}
        onLogin={account => setSession({ kind: 'signed-in', account })} />} />
      <Route path="/Login" element={<Navigate to="/login" replace />} />
      <Route path="/Register" element={<Navigate to="/register" replace />} />
      <Route path="*" element={<Navigate to="/login" replace state={{ next: location.pathname }} />} />
    </Routes>;
  }
  const account = session.account;
  const next = ['/', '/catalog', '/reservations'].includes(location.state?.next) ? location.state.next : '/';
  return <Routes>
    <Route element={<Shell account={account} theme={theme} logout={logout}
      signingOut={signingOut} error={logoutError} />}>
      <Route index element={<Overview />} />
      <Route path="catalog" element={<Catalog account={account} />} />
      <Route path="reservations" element={<Reservations account={account} />} />
      <Route path="search" element={<Navigate to="/catalog" replace />} />
      <Route path="login" element={<Navigate to={next} replace />} />
      <Route path="register" element={<Navigate to="/" replace />} />
      <Route path="*" element={<><h1>Page unavailable</h1><Link to="/">Open library overview</Link></>} />
    </Route>
  </Routes>;
}
