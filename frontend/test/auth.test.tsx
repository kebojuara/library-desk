import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { Auth } from '../src/pages/Auth';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('toggles password visibility and disables sign-in while the server responds', async () => {
  let reject!: (error: Error) => void;
  const login = vi.spyOn(api, 'login').mockImplementation(() => new Promise((_, onError) => { reject = onError; }));
  render(<MemoryRouter><Auth mode="login" theme={null} onLogin={vi.fn()} /></MemoryRouter>);
  const user = userEvent.setup();
  const input = screen.getByLabelText('Password') as HTMLInputElement;
  await user.click(screen.getByRole('button', { name: 'Show password' }));
  expect(input.type).toBe('text');
  await user.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(input.type).toBe('password');
  await user.type(screen.getByLabelText('Email address'), 'reader@example.test');
  await user.type(input, 'Fixture-password-12');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(login).toHaveBeenCalledTimes(1);
  expect((screen.getByRole('button', { name: 'Submitting…' }) as HTMLButtonElement).disabled).toBe(true);
  reject(new Error('Invalid email or password.'));
  expect((await screen.findByRole('alert')).textContent).toContain('Invalid email or password.');
  await waitFor(() => expect((screen.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement).disabled).toBe(false));
});

it('reports a password mismatch before a registration goes to the server', async () => {
  const register = vi.spyOn(api, 'register');
  const user = userEvent.setup();
  render(<MemoryRouter><Auth mode="register" theme={null} onLogin={vi.fn()} /></MemoryRouter>);
  await user.type(screen.getByLabelText('Full name'), 'Fixture member');
  await user.type(screen.getByLabelText('Email address'), 'fixture@example.test');
  await user.type(screen.getByLabelText('Date of birth'), '2000-01-01');
  await user.type(screen.getByLabelText('Password', { exact: true }), 'Fixture-password-a');
  await user.type(screen.getByLabelText('Repeat password'), 'Fixture-password-b');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Passwords do not match.');
  expect(register).not.toHaveBeenCalled();
});
