import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import type { Account } from '../src/api';
import { Catalog } from '../src/pages/Catalog';

const account: Account = { id: 'member', name: 'Test member', email: 'test@example.test', role: 'MEMBER' };
const books = [
  { isbn: '97600001', title: 'Zoology', publisher: 'Test press', pages: 24, available: 0 },
  { isbn: '97600002', title: 'Astronomy', publisher: 'Fixture press', pages: 12, available: 2 },
];

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function catalog() {
  return render(<MemoryRouter><Catalog account={account} /></MemoryRouter>);
}

describe('catalog', () => {
  it('shows loading, reports a server error and retries into an empty catalog', async () => {
    let reject!: (error: Error) => void;
    vi.spyOn(api, 'books').mockImplementationOnce(() => new Promise((_, onError) => { reject = onError; }))
      .mockResolvedValueOnce([]);
    catalog();
    expect(screen.getByText('Loading catalog titles…')).toBeTruthy();
    reject(new Error('Catalog service unavailable.'));
    expect((await screen.findByRole('alert')).textContent).toContain('Catalog service unavailable.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('The catalog has no titles yet.')).toBeTruthy();
  });

  it('filters catalog rows and clears filters without exposing administrator controls', async () => {
    vi.spyOn(api, 'books').mockResolvedValue(books);
    catalog();
    expect(await screen.findByRole('heading', { name: 'Astronomy' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add titles' })).toBeNull();
    expect((screen.getByRole('button', { name: 'Reserve Zoology' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Availability'), 'available');
    expect(screen.queryByRole('heading', { name: 'Zoology' })).toBeNull();
    const query = screen.getByRole('searchbox', { name: 'Search catalog' });
    await userEvent.type(query, 'no matches');
    expect(await screen.findByText('No titles match your filters.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2));
  });
});
