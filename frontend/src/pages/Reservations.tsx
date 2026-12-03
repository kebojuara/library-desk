import { useState } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../api';
import type { Account, Reservation, ReservationStatus } from '../api';
import { bookTitle } from '../components/Books';
import { Dialog, EmptyState, Loading, Notice, RequestError, SelectField } from '../components/Controls';
import { ReservationTable, statusLabels } from '../components/ReservationTable';
import { useResource } from '../useResource';

async function loadReservations(signal: AbortSignal) {
  const [books, reservations] = await Promise.all([api.books(signal), api.reservations(signal)]);
  return { titles: new Map(books.map(book => [book.isbn, bookTitle(book)])), reservations };
}

export function Reservations({ account }: { account: Account }) {
  const administrative = account.role === 'ADMIN';
  const [filter, setFilter] = useState<ReservationStatus | 'all'>('all');
  const [target, setTarget] = useState<Reservation | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { state, reload } = useResource(loadReservations);
  const rows = state.kind === 'ready' ? state.value.reservations.filter(row => filter === 'all' || row.status === filter) : [];

  async function cancel() {
    if (!target || pending) return;
    setError('');
    setPending(true);
    try {
      await api.cancel(target.bookingId);
      setNotice(target.status === 'LEGACY' ? 'Legacy record closed.' : 'Reservation cancelled. Copies are available again.');
      setTarget(null);
      reload();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  const closingLegacy = target?.status === 'LEGACY';
  const targetTitle = target?.isbn && state.kind === 'ready'
    ? state.value.titles.get(target.isbn) ?? target.isbn : 'this reservation';

  return <>
    <header className="page-heading"><div><h1>{administrative ? 'Reservations' : 'My reservations'}</h1>
      <p>Review active reservations and their history.</p></div>
      <Link className="button primary" to="/catalog">Open catalog</Link>
    </header>
    {notice && <Notice>{notice}</Notice>}
    <section className="panel reservation-panel" aria-labelledby="history-heading">
      <header className="section-heading history-heading"><div><h2 id="history-heading">Reservation history</h2>
        {state.kind === 'ready' && <p className="muted" role="status">{rows.length} {rows.length === 1 ? 'record' : 'records'}</p>}</div>
      <SelectField label="Status" value={filter}
        onChange={event => setFilter(event.target.value as ReservationStatus | 'all')}>
        <option value="all">All statuses</option>
        {(Object.keys(statusLabels) as ReservationStatus[])
          .filter(status => administrative || !status.startsWith('LEGACY'))
          .map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
      </SelectField></header>
    {state.kind === 'loading' && <Loading>Loading reservations…</Loading>}
    {state.kind === 'error' && <RequestError message={state.message} retry={reload} />}
    {state.kind === 'ready' && (rows.length
      ? <ReservationTable rows={rows} titles={state.value.titles} showMember={administrative}
        onAction={row => { setError(''); setTarget(row); }} />
      : <EmptyState art={filter === 'all' ? 'reservations' : 'search'}
        title={filter === 'all' ? 'No reservation activity' : 'No matching reservations'}
        action={filter === 'all' ? <Link className="button" to="/catalog">Browse catalog</Link>
          : <button className="button" type="button" onClick={() => setFilter('all')}>Clear status filter</button>}>
        {filter === 'all' ? 'There are no reservations yet.' : 'No reservations match this status.'}
      </EmptyState>)}
    </section>
    {target && <Dialog title={closingLegacy ? 'Close legacy record' : 'Cancel reservation'}
      pending={pending} onClose={() => setTarget(null)}
      description={closingLegacy ? `Close the unassigned record for ${targetTitle}? Stock stays the same.`
        : `Cancel the reservation for ${targetTitle}? The copies will return to the catalog.`}>
      {error && <p role="alert" className="inline-error">{error}</p>}
      <div className="dialog-actions">
        <button className="button" type="button" onClick={() => setTarget(null)} disabled={pending}>Keep record</button>
        <button className="button danger" type="button" onClick={cancel} disabled={pending}>
          {pending ? 'Saving…' : closingLegacy ? 'Close record' : 'Cancel reservation'}
        </button>
      </div>
    </Dialog>}
  </>;
}
