import { Link } from 'react-router';
import { BookOpenIcon, ClipboardDocumentListIcon, Square2StackIcon } from '@heroicons/react/24/outline';
import { api } from '../api';
import { Availability, BookCover, bookTitle } from '../components/Books';
import { EmptyState, Loading, RequestError } from '../components/Controls';
import { ReservationTable } from '../components/ReservationTable';
import { useResource } from '../useResource';

async function loadOverview(signal: AbortSignal) {
  const [books, count, reservations] = await Promise.all([
    api.books(signal), api.count(signal), api.reservations(signal),
  ]);
  return { books, count, reservations };
}

export function Overview() {
  const { state, reload } = useResource(loadOverview);
  return <>
    <header className="page-heading">
      <div><h1>Library overview</h1><p>Check collection stock and reservation activity.</p></div>
      <Link className="button primary" to="/catalog"><BookOpenIcon aria-hidden="true" /> Open catalog</Link>
    </header>
    {state.kind === 'loading' && <Loading layout="shelf">Loading the collection and reservations…</Loading>}
    {state.kind === 'error' && <RequestError message={state.message} retry={reload} />}
    {state.kind === 'ready' && <>
      <dl className="totals">
        {[
          { label: 'Catalog titles', value: state.value.count, icon: BookOpenIcon },
          { label: 'Available copies', value: state.value.books.reduce((sum, book) => sum + book.available, 0), icon: Square2StackIcon },
          { label: 'Active reservations', value: state.value.reservations.filter(row => row.status === 'ACTIVE').length, icon: ClipboardDocumentListIcon },
        ].map(({ label, value, icon: Icon }) => <div className="metric" key={label}>
          <dt><span>{label}</span><span className="metric-icon" aria-hidden="true"><Icon /></span></dt><dd>{value}</dd>
        </div>)}
      </dl>
      <section className="panel workspace-section" aria-labelledby="overview-catalog">
        <header className="section-heading"><h2 id="overview-catalog">From the collection</h2>
          <Link className="button quiet" to="/catalog">View catalog</Link></header>
        {state.value.books.length === 0
          ? <EmptyState title="The collection is empty" action={<Link className="button" to="/catalog">Browse catalog</Link>}>
            The catalog has no titles yet.
          </EmptyState>
          : <ul className="book-grid overview-shelf">{state.value.books.slice(0, 4).map(book =>
            <li key={book.isbn}>
              <Link className="book-preview" to={`/catalog?q=${encodeURIComponent(book.isbn)}`}>
                <BookCover book={book} />
                <div className="preview-details"><h3 title={bookTitle(book)}>{bookTitle(book)}</h3>
                  {book.publisher && <p className="muted book-publisher" title={book.publisher}>{book.publisher}</p>}
                  <Availability count={book.available} />
                </div>
              </Link>
            </li>)}</ul>}
      </section>
      <section className="panel workspace-section" aria-labelledby="overview-reservations">
        <header className="section-heading"><h2 id="overview-reservations">Recent reservations</h2>
          <Link className="button quiet" to="/reservations">Open reservations</Link></header>
        {state.value.reservations.length === 0
          ? <EmptyState art="reservations" title="No reservation activity">There are no reservations to review.</EmptyState>
          : <ReservationTable rows={state.value.reservations.slice(0, 5)}
            titles={new Map(state.value.books.map(book => [book.isbn, bookTitle(book)]))} />}
      </section>
    </>}
  </>;
}
