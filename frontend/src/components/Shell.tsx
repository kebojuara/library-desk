import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { ArrowRightOnRectangleIcon, Bars3Icon, ClipboardDocumentListIcon, RectangleGroupIcon,
  BookOpenIcon, MoonIcon, SunIcon, XMarkIcon } from '@heroicons/react/24/outline';
import type { Account } from '../api';
import { Brand } from './Brand';
import { Dialog } from './Controls';

const destinations = [
  { path: '/', label: 'Overview', icon: RectangleGroupIcon },
  { path: '/catalog', label: 'Catalog', icon: BookOpenIcon },
  { path: '/reservations', label: 'Reservations', icon: ClipboardDocumentListIcon },
];

export function ThemeButton({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  const Icon = dark ? SunIcon : MoonIcon;
  return <button className="button quiet theme-button" type="button" onClick={toggle}>
    <Icon aria-hidden="true" /> <span>{dark ? 'Light mode' : 'Dark mode'}</span>
  </button>;
}

export function Shell({ account, theme, logout, signingOut, error }: {
  account: Account; theme: ReactNode; logout: () => void; signingOut: boolean; error: string;
}) {
  const location = useLocation();
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const open = menuAt === location.key;
  const section = destinations.find(item => item.path === location.pathname)?.label;
  const initials = account.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  const wordmark = <NavLink to="/" className="wordmark" aria-label="Library Desk overview" onClick={() => setMenuAt(null)}><Brand /></NavLink>;
  const navigation = <nav className="workspace-nav" aria-label="Workspace">
    <p className="nav-label" aria-hidden="true">Workspace</p>
    {destinations.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path}
      end={path === '/'} onClick={() => setMenuAt(null)}><Icon aria-hidden="true" /> <span>{label}</span></NavLink>)}
  </nav>;
  const profile = <div className="rail-account">
    <div className="account-summary">
      <span className="initial-avatar" aria-hidden="true">{initials || 'LD'}</span>
      <div><strong title={account.name}>{account.name}</strong>
        <small>{account.role === 'ADMIN' ? 'Administrator' : 'Member'}</small></div>
    </div>
    {error && <p role="alert" className="inline-error">{error}</p>}
    <button className="button quiet sign-out" type="button" disabled={signingOut} onClick={logout}>
      <ArrowRightOnRectangleIcon aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
    </button>
  </div>;
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="rail">{wordmark}{navigation}{profile}</aside>
    <div className="workspace">
      <header className="topbar">
        <div className="mobile-brand">{wordmark}</div>
        <button className="button quiet menu-button" type="button" aria-expanded={open} aria-haspopup="dialog"
          onClick={() => setMenuAt(location.key)}><Bars3Icon aria-hidden="true" /> Menu</button>
        <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{section ?? 'Library Desk'}</strong></div>
        <div className="desktop-theme">{theme}</div>
      </header>
      <main id="main" tabIndex={-1}><Outlet /></main>
      <footer>Library Desk 1.0</footer>
    </div>
    {open && <Dialog drawer title="Workspace menu" onClose={() => setMenuAt(null)}>
      <div className="drawer-header">{wordmark}
        <button className="button quiet icon-button" type="button" aria-label="Close menu" onClick={() => setMenuAt(null)}>
          <XMarkIcon aria-hidden="true" />
        </button>
      </div>
      {navigation}<div className="drawer-bottom">{theme}{profile}</div>
    </Dialog>}
  </div>;
}
