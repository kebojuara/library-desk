import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const credentials = { email: process.env.LMS_E2E_ADMIN_EMAIL, password: process.env.LMS_E2E_ADMIN_PASSWORD };
const fixturePassword = 'Reader-fixture-pass-28';

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('member registers, signs in, filters the catalog, reserves and cancels copies', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByRole('link', { name: 'Create a member account' }).click();

  const email = `reader-${randomUUID()}@example.test`;
  await page.getByLabel('Full name').fill('E2E test member');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Date of birth').fill('2000-01-01');
  await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
  await page.getByLabel('Repeat password').fill('Another-test-value-28');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toHaveText('Passwords do not match.');
  await page.getByLabel('Repeat password').fill(fixturePassword);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Account created. Sign in with your email.')).toBeVisible();

  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await signIn(page, email, 'Wrong-fixture-password');
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
  await signIn(page, email, fixturePassword);
  await expect(page.getByRole('heading', { name: 'Library overview' })).toBeVisible();
  await page.getByRole('link', { name: 'Open catalog' }).click();
  await expect(page.getByRole('heading', { name: 'Book catalog' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add titles' })).toHaveCount(0);

  const entries = page.locator('article.catalog-book');
  await expect(entries.first()).toBeVisible();
  const sample = await entries.filter({ hasText: /\d+ available/ }).first().getByRole('heading').innerText();
  await page.getByRole('searchbox').fill('no title matches this test fixture');
  await expect(page.getByText('No titles match your filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Availability').selectOption('available');
  await page.getByLabel('Sort by').selectOption('stock');
  await page.getByRole('searchbox').fill(sample);
  const book = entries.filter({ has: page.getByRole('heading', { name: sample, exact: true }) }).first();
  const getStock = async () => Number((await book.locator('.stock').innerText()).match(/\d+/)?.[0] ?? 0);
  const available = await getStock();

  await book.getByRole('button', { name: `Reserve ${sample}` }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(book.getByRole('button', { name: `Reserve ${sample}` })).toBeFocused();
  await book.getByRole('button', { name: `Reserve ${sample}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reserve', exact: true }).click();
  await expect(page.getByText(`Reserved 1 copy of ${sample}.`)).toBeVisible();
  await expect.poll(getStock).toBe(available - 1);

  await page.getByRole('link', { name: 'Reservations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My reservations' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'My reservations' })).toBeVisible();
  await expect(page.getByRole('row', { name: new RegExp(sample.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&')) })).toBeVisible();
  await page.getByRole('button', { name: `Cancel: ${sample}` }).click();
  await page.getByRole('button', { name: 'Keep record' }).click();
  await page.getByRole('button', { name: `Cancel: ${sample}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel reservation' }).click();
  await page.getByLabel('Status').selectOption('CANCELLED');
  await expect(page.getByRole('cell', { name: 'Cancelled', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Open catalog' }).click();
  await page.getByRole('searchbox').fill(sample);
  await expect.poll(getStock).toBe(available);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  const response = await page.request.get('/api/getBookingDetails');
  expect(response.status()).toBe(401);
  expect(errors).toEqual([]);
});

test('administrator adds a batch, edits metadata and removes selected titles', async ({ page }) => {
  test.skip(!credentials.email || !credentials.password, 'Set credentials for an isolated database administrator.');
  await page.goto('/login');
  await signIn(page, credentials.email!, credentials.password!);
  await expect(page.getByRole('heading', { name: 'Library overview' })).toBeVisible();
  await page.getByRole('link', { name: 'Open catalog' }).click();
  const initial = await page.request.get('/api/count');
  const originalCount = await initial.json() as number;
  const suffix = randomUUID().slice(0, 8);
  const first = `E2E catalog fixture ${suffix} A`;
  const second = `E2E catalog fixture ${suffix} B`;
  await page.getByRole('button', { name: 'Add titles' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add another title' }).click();
  await dialog.getByRole('button', { name: 'Remove input for title 2' }).click();
  await dialog.getByRole('button', { name: 'Add another title' }).click();
  for (const [index, title] of [first, second].entries()) {
    const group = dialog.getByRole('group', { name: `Title ${index + 1}` });
    await group.getByLabel('ISBN').fill(`E2E-${suffix}-${index}`);
    await group.getByLabel('Title', { exact: true }).fill(title);
    await group.getByLabel('Publisher').fill('E2E test press');
    await group.getByLabel('Pages').fill('40');
    await group.getByLabel('Available copies').fill('2');
  }
  await dialog.getByRole('button', { name: 'Save titles' }).click();
  await expect(page.getByText('Added 2 titles to the catalog.')).toBeVisible();
  expect(await (await page.request.get('/api/count')).json()).toBe(originalCount + 2);

  await page.getByRole('searchbox').fill(suffix);
  await page.getByRole('button', { name: `Edit ${first}` }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill(first + ' revised');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: first + ' revised' })).toBeVisible();

  await page.getByLabel(`Select ${first} revised`).check();
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByLabel(`Select ${first} revised`)).not.toBeChecked();
  await page.getByLabel(`Select ${first} revised`).check();
  await page.getByLabel(`Select ${second}`).check();
  await page.getByRole('button', { name: 'Remove selected', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove selected titles' }).click();
  await expect(page.getByText('Removed 2 titles.')).toBeVisible();
  expect(await (await page.request.get('/api/count')).json()).toBe(originalCount);
  await expect(page.getByText('No titles match your filters.')).toBeVisible();

  const extra = Array.from({ length: 9 }, (_, index) => ({
    isbn: `E2E-PAGE-${suffix}-${index}`,
    title: `E2E pagination ${suffix} ${index}`,
    pages: 10,
    available: 0,
  }));
  const csrf = async () => {
    const token = await (await page.request.get('/auth/csrf')).json();
    return { [token.headerName]: token.token };
  };
  expect((await page.request.post('/api/addBook', { data: extra, headers: await csrf() })).status()).toBe(200);
  try {
    await page.reload();
    await page.getByRole('searchbox').fill(`E2E pagination ${suffix}`);
    await expect(page.getByText('Page 1 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page.getByText('Page 1 of 2')).toBeVisible();
  } finally {
    expect((await page.request.post('/api/delBook', {
      data: extra.map(({ isbn }) => ({ isbn })), headers: await csrf(),
    })).status()).toBe(204);
  }
});

test('screens reflow, have no axe violations and work with theme and keyboard', async ({ page }) => {
  test.skip(!credentials.email || !credentials.password, 'Set credentials for an isolated database administrator.');
  const path = process.env.LMS_SCREENSHOT_DIR;
  if (path) await mkdir(path, { recursive: true });

  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const check = async (label: string, width: number, theme = 'light') => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('14px Inter'))).toBe(true);
    if (label === 'catalog') {
      const geometry = await page.getByRole('searchbox').evaluate(input => {
        const group = input.closest('.input-group')!;
        const addon = group.querySelector('svg')!.getBoundingClientRect();
        const select = document.querySelector('.select-shell')!;
        const chevron = select.querySelector('svg')!.getBoundingClientRect();
        return {
          leading: addon.left - group.getBoundingClientRect().left,
          gap: input.getBoundingClientRect().left - addon.right,
          inset: select.getBoundingClientRect().right - chevron.right,
          reserve: parseFloat(getComputedStyle(select.querySelector('select')!).paddingRight),
          appearance: getComputedStyle(select.querySelector('select')!).appearance,
        };
      });
      expect(geometry.leading).toBeGreaterThanOrEqual(12);
      expect(geometry.gap).toBeGreaterThanOrEqual(8);
      expect(geometry.inset).toBeGreaterThanOrEqual(12);
      expect(geometry.reserve).toBeGreaterThanOrEqual(36);
      expect(geometry.appearance).toBe('none');
    }
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations, `${label}, ${width}px, ${theme}`).toEqual([]);
    if (path) await page.screenshot({ path: join(path, `${label}-${width}-${theme}.png`), fullPage: true });
  };
  const viewports = [
    { width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 768, height: 1024 },
    { width: 320, height: 844 }, { width: 390, height: 844 },
  ];

  await page.goto('/login');
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
    await check('register', viewport.width);
    await page.getByRole('button', { name: 'Dark mode' }).click();
    await check('register', viewport.width, 'dark');
    await page.getByRole('link', { name: 'Back to sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await check('login', viewport.width, 'dark');
    const eye = await page.getByRole('button', { name: 'Show password' }).boundingBox();
    expect(eye?.width).toBeGreaterThanOrEqual(44);
    expect(eye?.height).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Light mode' }).click();
    await check('login', viewport.width);
  }

  await signIn(page, credentials.email!, credentials.password!);
  await expect(page.getByRole('heading', { name: 'Library overview' })).toBeVisible();
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const [route, label, heading] of [
      ['/', 'overview', 'Library overview'],
      ['/catalog', 'catalog', 'Book catalog'],
      ['/reservations', 'reservations', 'Reservations'],
    ]) {
      await page.goto(route);
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await expect(page.getByRole('main').getByText(/^Loading/)).toHaveCount(0);
      await check(label, viewport.width);
    }
  }
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Overview' }).focus();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toHaveCount(0);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await check('reservations-menu', 390, 'dark');
  await page.getByRole('button', { name: 'Close menu' }).click();
  await check('reservations', 390, 'dark');
  for (const viewport of [...viewports].reverse()) {
    await page.setViewportSize(viewport);
    for (const [route, label] of [['/', 'overview'], ['/catalog', 'catalog'], ['/reservations', 'reservations']]) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('main').getByText(/^Loading/)).toHaveCount(0);
      await check(label, viewport.width, 'dark');
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.locator('main .button').first().evaluate(element => getComputedStyle(element).transitionDuration))
    .toBe('0s');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('button', { name: 'Light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});
