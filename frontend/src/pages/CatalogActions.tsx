import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorMessage } from '../api';
import type { Book, BookInput } from '../api';
import { bookTitle } from '../components/Books';
import { Dialog, Field } from '../components/Controls';

export type CatalogAction =
  | { kind: 'reserve'; book: Book }
  | { kind: 'edit'; book: Book }
  | { kind: 'add' }
  | { kind: 'remove'; isbns: string[] };

export function CatalogActions({ action, close, complete }: {
  action: CatalogAction; close: () => void; complete: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState([0]);
  const nextRow = useRef(1);
  const requestKey = useRef<{ quantity: number; value: string } | null>(null);
  const { kind } = action;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? '').trim();
    setError('');
    setPending(true);
    try {
      if (action.kind === 'reserve') {
        const quantity = Number(value('quantity'));
        if (requestKey.current?.quantity !== quantity) {
          requestKey.current = { quantity, value: crypto.randomUUID() };
        }
        await api.reserve(action.book.isbn, quantity, requestKey.current.value);
        complete(`Reserved ${quantity} ${quantity === 1 ? 'copy' : 'copies'} of ${bookTitle(action.book)}.`);
      } else if (action.kind === 'remove') {
        await api.remove(action.isbns);
        complete(`Removed ${action.isbns.length} ${action.isbns.length === 1 ? 'title' : 'titles'}.`);
      } else if (action.kind === 'edit') {
        await api.edit(action.book.isbn, {
          title: value('title-0'), publisher: value('publisher-0'), pages: Number(value('pages-0')),
        });
        complete('Title details saved.');
      } else {
        const books: BookInput[] = rows.map(id => ({
          isbn: value(`isbn-${id}`), title: value(`title-${id}`), publisher: value(`publisher-${id}`),
          pages: Number(value(`pages-${id}`)), available: Number(value(`available-${id}`)),
        }));
        await api.add(books);
        complete(`Added ${books.length} ${books.length === 1 ? 'title' : 'titles'} to the catalog.`);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  const labels = {
    reserve: ['Reserve copies', 'Reserve'],
    remove: ['Remove titles', 'Remove selected titles'],
    add: ['Add titles', 'Save titles'],
    edit: ['Edit title', 'Save changes'],
  }[kind];

  const descriptions = {
    add: 'Enter the ISBN, title, page count, and available copies for each entry.',
    edit: 'Update title details. The ISBN and available copies stay the same.',
    reserve: action.kind === 'reserve' ? bookTitle(action.book) : undefined,
    remove: 'Titles with reservation history are protected.',
  };
  return <Dialog title={labels[0]} description={descriptions[kind]} onClose={close} pending={pending}>
    <form className="form-stack" onSubmit={submit}>
      {action.kind === 'reserve' && <>
        <Field label="Copies" name="quantity" type="number" defaultValue={1} min={1}
          max={action.book.available} required hint={`${action.book.available} available`} />
      </>}
      {action.kind === 'remove' && <p>Remove {action.isbns.length} selected {action.isbns.length === 1 ? 'title' : 'titles'}?</p>}
      {action.kind === 'edit' && <BookFields id={0} book={action.book} />}
      {action.kind === 'add' && <>
        {rows.map((id, index) => <fieldset className="book-fields" key={id}>
          <legend>{rows.length > 1 ? `Title ${index + 1}` : 'Title details'}</legend>
          <BookFields id={id} />
          {rows.length > 1 && <button className="button" type="button" disabled={pending}
            aria-label={`Remove input for title ${index + 1}`}
            onClick={() => setRows(items => items.filter(item => item !== id))}>Remove this input</button>}
        </fieldset>)}
        <button className="button" type="button" disabled={pending || rows.length === 100}
          onClick={() => { const id = nextRow.current++; setRows(items => [...items, id]); }}>Add another title</button>
      </>}
      {error && <p role="alert" className="inline-error">{error}</p>}
      <div className="dialog-actions">
        <button className="button" type="button" onClick={close} disabled={pending}>Close</button>
        <button className={kind === 'remove' ? 'button danger' : 'button primary'} type="submit" disabled={pending}>
          {pending ? 'Saving…' : labels[1]}
        </button>
      </div>
    </form>
  </Dialog>;
}

function BookFields({ id, book }: { id: number; book?: Book }) {
  return <div className="form-stack">
    {book ? <p className="identifier">ISBN {book.isbn}</p>
      : <Field label="ISBN" name={`isbn-${id}`} required minLength={5} maxLength={64} />}
    <Field label="Title" name={`title-${id}`} required minLength={3} maxLength={255}
      defaultValue={book?.title ?? ''} />
    <Field label="Publisher" name={`publisher-${id}`} maxLength={255} defaultValue={book?.publisher ?? ''} />
    <div className="field-row">
      <Field label="Pages" name={`pages-${id}`} type="number" required min={1} max={2147483647}
        defaultValue={book?.pages ?? ''} />
      {!book && <Field label="Available copies" name={`available-${id}`} type="number" required min={0}
        max={2147483647} defaultValue={1} />}
    </div>
  </div>;
}
