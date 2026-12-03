import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

async function csrf(request: APIRequestContext) {
  const value = await (await request.get('/auth/csrf')).json();
  return { [value.headerName]: value.token };
}

test('account protection, authentication, CSRF and role boundaries', async ({ request }) => {
  expect((await request.get('/auth/session')).status()).toBe(204);
  expect((await request.get('/auth/me')).status()).toBe(401);

  const email = `auth-${randomUUID()}@example.test`;
  const password = 'Security-test-fixture-37';
  const fields = { email, password, repeatPassword: password, name: 'Security test member', dob: '2000-01-01' };
  expect((await request.post('/user/register', { data: fields })).status()).toBe(403);
  const registration = await request.post('/user/register', {
    data: { ...fields, dob: '2100-01-01' }, headers: await csrf(request),
  });
  expect(registration.status()).toBe(400);

  const created = await request.post('/user/register', {
    data: { ...fields, role: 'ADMIN' }, headers: await csrf(request),
  });
  expect(created.status()).toBe(200);
  const receipt = await created.json();
  expect(Object.keys(receipt)).toEqual(['id']);

  expect((await request.post('/user/register', {
    data: { ...fields, email: email.toUpperCase() }, headers: await csrf(request),
  })).status()).toBe(409);
  expect((await request.post('/api/addBook', {
    data: [], headers: await csrf(request),
  })).status()).toBe(401);

  const beforeCookie = (await request.storageState()).cookies.find(cookie => cookie.name === 'JSESSIONID');
  expect(beforeCookie?.httpOnly).toBe(true);
  expect(beforeCookie?.sameSite).toBe('Lax');
  expect((await request.post('/auth/login', {
    form: { email, password: 'Wrong-fixture-value-37' }, headers: await csrf(request),
  })).status()).toBe(401);
  expect((await request.post('/auth/login', {
    form: { email: email.toUpperCase(), password }, headers: await csrf(request),
  })).status()).toBe(204);
  const afterCookie = (await request.storageState()).cookies.find(cookie => cookie.name === 'JSESSIONID');
  expect(afterCookie?.value).toBeTruthy();
  expect(afterCookie?.value).not.toBe(beforeCookie?.value);
  expect(afterCookie?.httpOnly).toBe(true);
  const me = await (await request.get('/auth/me')).json();
  expect(me).toEqual({ id: receipt.id, name: fields.name, email, role: 'MEMBER' });

  expect((await request.post('/api/addBook', {
    data: [], headers: await csrf(request),
  })).status()).toBe(403);
  const cors = await request.fetch('/api/getBooks', {
    method: 'OPTIONS', headers: { Origin: 'https://unrelated.example.test', 'Access-Control-Request-Method': 'GET' },
  });
  expect(cors.headers()['access-control-allow-origin']).toBeUndefined();
  expect((await request.post('/auth/logout')).status()).toBe(403);
  expect((await request.post('/auth/logout', { headers: await csrf(request) })).status()).toBe(204);
  expect((await request.get('/api/getBooks')).status()).toBe(401);

  const unknownEmail = `unknown-${randomUUID()}@example.test`;
  for (let attempt = 1; attempt < 9; attempt++) {
    const denied = await request.post('/auth/login', {
      form: { email: unknownEmail, password }, headers: await csrf(request),
    });
    expect(denied.status()).toBe(401);
  }
  const throttled = await request.post('/auth/login', {
    form: { email: unknownEmail, password }, headers: await csrf(request),
  });
  expect(throttled.status()).toBe(429);
  expect(throttled.headers()['retry-after']).toBe('60');
});
