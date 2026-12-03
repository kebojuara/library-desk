export interface Account {
  id: string;
  name: string;
  email: string;
  role: 'MEMBER' | 'ADMIN';
}

export interface Book {
  isbn: string;
  title: string | null;
  publisher: string | null;
  pages: number | null;
  available: number;
}

export interface BookInput {
  isbn: string;
  title: string;
  publisher: string;
  pages: number;
  available: number;
}

export interface Registration {
  name: string;
  email: string;
  dob: string;
  password: string;
  repeatPassword: string;
}

export type ReservationStatus = 'ACTIVE' | 'CANCELLED' | 'LEGACY' | 'LEGACY_CLOSED';

export interface Reservation {
  bookingId: string;
  isbn: string | null;
  bookingDate: string | null;
  quantity: number | null;
  status: ReservationStatus;
  closedAt: string | null;
  memberName: string | null;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const SESSION_EXPIRED = 'lms-session-expired';

async function request<T>(path: string, options: RequestInit = {}, sessionRequired = true): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  let response: Response;
  try {
    response = await fetch(path, { ...options, credentials: 'same-origin', headers });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('The library server could not be reached. Try again.', { cause: error });
  }
  if (response.status === 401 && sessionRequired) {
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, typeof body.message === 'string'
      ? body.message : `Request failed (HTTP ${response.status}).`);
  }
  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T;
}

async function write<T>(
  path: string, body?: unknown, method = 'POST', sessionRequired = true, key?: string,
): Promise<T> {
  const csrf = await request<{ headerName: string; token: string }>('/auth/csrf', {}, false);
  const headers = new Headers();
  headers.set(csrf.headerName, csrf.token);
  if (key) headers.set('Idempotency-Key', key);
  const form = body instanceof URLSearchParams;
  if (body !== undefined && !form) headers.set('Content-Type', 'application/json');
  return request<T>(path, {
    method,
    headers,
    body: form ? body : JSON.stringify(body),
  }, sessionRequired);
}

export const api = {
  session: (signal?: AbortSignal) => request<Account | undefined>("/auth/session", { signal }, false),
  me: (signal?: AbortSignal) => request<Account>('/auth/me', { signal }, false),
  login: (email: string, password: string) =>
    write<void>('/auth/login', new URLSearchParams({ email, password }), 'POST', false),
  logout: () => write<void>('/auth/logout'),
  register: (value: Registration) => write<{ id: string }>('/user/register', value, 'POST', false),
  books: (signal?: AbortSignal) => request<Book[]>('/api/getBooks', { signal }),
  count: (signal?: AbortSignal) => request<number>('/api/count', { signal }),
  reservations: (signal?: AbortSignal) => request<Reservation[]>('/api/getBookingDetails', { signal }),
  reserve: (isbn: string, quantity: number, key: string) =>
    write<Reservation>('/api/makeBooking', { isbn, quantity }, 'POST', true, key),
  cancel: (bookingId: string) => write<void>('/api/cancelBooking', { bookingId }),
  add: (books: BookInput[]) => write<void>('/api/addBook', books),
  edit: (isbn: string, values: Pick<BookInput, 'title' | 'publisher' | 'pages'>) =>
    write<Book>(`/api/books?isbn=${encodeURIComponent(isbn)}`, values, 'PUT'),
  remove: (isbns: string[]) => write<void>('/api/delBook', isbns.map(isbn => ({ isbn }))),
};

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request failed. Try again.';
}
