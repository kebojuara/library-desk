import process from 'node:process';
import { URL } from 'node:url';
import { request } from '@playwright/test';

const baseURL = new URL(process.env.LMS_E2E_URL ?? 'http://127.0.0.1:18086');
if (baseURL.hostname !== '127.0.0.1' || baseURL.port !== '18086') {
  throw new Error('The test seed runs only on the disposable instance on 127.0.0.1:18086.');
}
const email = process.env.LMS_E2E_ADMIN_EMAIL;
const password = process.env.LMS_E2E_ADMIN_PASSWORD;
if (!email?.endsWith('@example.test') || !password) {
  throw new Error('Set credentials for a disposable example.test administrator.');
}

const context = await request.newContext({ baseURL: baseURL.origin });
async function post(path, options, expected) {
  const csrf = await context.get('/auth/csrf');
  if (!csrf.ok()) throw new Error('The test instance did not issue a CSRF token.');
  const { headerName, token } = await csrf.json();
  const response = await context.post(path, { ...options, headers: { [headerName]: token } });
  if (response.status() !== expected) throw new Error(`${path} returned HTTP ${response.status()}.`);
}

try {
  await post('/auth/login', { form: { email, password } }, 204);
  const books = await context.get('/api/getBooks');
  if (!books.ok() || (await books.json()).length) {
    throw new Error('The test seed requires a fresh, empty catalog.');
  }
  await post('/api/addBook', {
    data: [{ isbn: 'e2e-fixture-001', title: 'Notebook for a Paper Garden', publisher: 'Test Press', pages: 128, available: 6 }],
  }, 200);
} finally {
  await context.dispose();
}
