import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api';
import type { Account, Book } from '../api';
import { Availability, BookCover, bookTitle } from '../components/Books';
import { EmptyState, Field, Loading, Notice, RequestError, SelectionBox, SelectField } from '../components/Controls';
import { useResource } from '../useResource';
import { CatalogActions } from './CatalogActions';
import type { CatalogAction } from './CatalogActions';

const PAGE_SIZE = 8;

export function Catalog({ account }: { account: Account }) {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [availability, setAvailability] = useState('all');
  const [order, setOrder] = useState('title');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState<CatalogAction | null>(null);
  const [notice, setNotice] = useState('');
  const { state, reload } = useResource(api.books);
  const administrator = account.role === 'ADMIN';
  const books = state.kind === 'ready' ? state.value : [];
  const term = query.trim().toLocaleLowerCase();
  const filtered = books.filter(book =>
    (!term || [book.isbn, book.title, book.publisher].some(value => value?.toLocaleLowerCase().includes(term)))
    && (availability === 'all' || (availability === 'available' ? book.available > 0 : book.available === 0)));
  filtered.sort((first, second) => order === 'stock'
    ? second.available - first.available || bookTitle(first).localeCompare(bookTitle(second))
    : bookTitle(first).localeCompare(bookTitle(second)));
  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function toggle(isbn: string) {
    setSelected(items => items.includes(isbn) ? items.filter(item => item !== isbn) : [...items, isbn]);
  }

  function complete(message: string) {
    setAction(null);
    setNotice(message);
    setSelected([]);
    reload();
  }

  function resetFilters() {
    setQuery('');
    setAvailability('all');
    setPage(1);
  }

  return <>
    <header className="page-heading"><div><h1>Book catalog</h1><p>Find titles by name, ISBN, or publisher.</p></div>
      {administrator && <button type="button" className="button primary" onClick={() => setAction({ kind: 'add' })}>
        <PlusIcon aria-hidden="true" /> Add titles
      </button>}
    </header>
    {notice && <Notice>{notice}</Notice>}
    <div className="catalog-filters">
      <div className="catalog-search">
        <Field leading={<MagnifyingGlassIcon />} label="Search catalog" type="search" value={query} placeholder="Title, ISBN, or publisher"
          onChange={event => { setQuery(event.target.value); setPage(1); }} />
      </div>
        <SelectField label="Availability" value={availability}
          onChange={event => { setAvailability(event.target.value); setPage(1); }}>
          <option value="all">All titles</option><option value="available">Available</option>
          <option value="unavailable">Out of stock</option>
        </SelectField>
        <SelectField label="Sort by" value={order} onChange={event => { setOrder(event.target.value); setPage(1); }}>
          <option value="title">Title A–Z</option><option value="stock">Most available</option>
        </SelectField>
    </div>
    {state.kind === 'loading' && <Loading layout="shelf">Loading catalog titles…</Loading>}
    {state.kind === 'error' && <RequestError message={state.message} retry={reload} />}
    {state.kind === 'ready' && <section className="panel catalog-panel" aria-label="Catalog results">
      <div className="catalog-results">
        <p role="status">{filtered.length} {filtered.length === 1 ? 'title' : 'titles'}</p>
        {selected.length > 0 && <div className="batch-actions">
          <span>{selected.length} selected</span>
          <button type="button" className="button" onClick={() => setSelected([])}>Clear selection</button>
          <button type="button" className="button danger" onClick={() => setAction({ kind: 'remove', isbns: selected })}>
            Remove selected
          </button>
        </div>}
      </div>
      {visible.length === 0 ? <EmptyState art={books.length ? 'search' : 'catalog'}
        title={books.length ? 'No matching titles' : 'Start your collection'}
        action={books.length ? <button type="button" className="button" onClick={resetFilters}>Clear filters</button> : undefined}>
        {books.length ? 'No titles match your filters.' : 'The catalog has no titles yet.'}
      </EmptyState>
        : <ul className="book-grid">{visible.map(book => <li key={book.isbn}>
          <CatalogBook book={book} administrator={administrator} selected={selected.includes(book.isbn)}
            toggle={() => toggle(book.isbn)} edit={() => setAction({ kind: 'edit', book })}
            reserve={() => setAction({ kind: 'reserve', book })} />
        </li>)}</ul>}
      {lastPage > 1 && <nav className="pagination" aria-label="Catalog pages">
        <button className="button" type="button" onClick={() => setPage(currentPage - 1)}
          disabled={currentPage === 1}>Previous</button>
        <span aria-live="polite">Page {currentPage} of {lastPage}</span>
        <button className="button" type="button" onClick={() => setPage(currentPage + 1)}
          disabled={currentPage === lastPage}>Next</button>
      </nav>}
    </section>}
    {action && <CatalogActions action={action} close={() => setAction(null)} complete={complete} />}
  </>;
}

function CatalogBook({ book, administrator, selected, toggle, edit, reserve }: {
  book: Book; administrator: boolean; selected: boolean; toggle: () => void; edit: () => void; reserve: () => void;
}) {
  const title = bookTitle(book);
  return <article className="catalog-book">
    <BookCover book={book} />
    <div className="book-entry">
      <h2 title={title}>{title}</h2>
      {book.publisher && <p className="book-publisher" title={book.publisher}>{book.publisher}</p>}
      <p className="identifier">{book.isbn} {book.pages ? <span>· {book.pages} pages</span> : null}</p>
      <Availability count={book.available} />
      <div className="book-actions">
        <button className="button" type="button" disabled={book.available === 0}
          aria-label={`Reserve ${title}`} onClick={reserve}>Reserve</button>
        {administrator && <button className="button" type="button"
          aria-label={`Edit ${title}`} onClick={edit}>Edit</button>}
        {administrator && <SelectionBox checked={selected} onChange={toggle} label={`Select ${title}`} />}
      </div>
    </div>
  </article>;
}
