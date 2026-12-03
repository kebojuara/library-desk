import type { Book } from '../api';

export const bookTitle = (book: Book) => book.title?.trim() || 'Untitled book';

const artwork = [
  <><circle cx="69" cy="76" r="44" fill="currentColor" opacity=".34" /><circle cx="69" cy="76" r="31" /><path d="M13 76h108M69 21v110" opacity=".62" /></>,
  <><path d="M0 116 43 41l51 75ZM49 116l45-86 44 86Z" fill="currentColor" fillOpacity=".55" /><path d="M5 115h118M29 67l14-26 15 23m21-7 15-27 15 28" fill="none" /></>,
  <><rect x="27" y="34" width="79" height="79" rx="6" transform="rotate(17 67 74)" strokeWidth="10" strokeOpacity=".78" /><rect x="36" y="46" width="61" height="61" rx="4" transform="rotate(-15 67 77)" /></>,
  <><path d="M67 117c-47-17-61-57 0-88 61 31 47 71 0 88Z" fill="currentColor" fillOpacity=".51" /><path d="M67 30v105M40 69l27 27 26-27m-42-7 16 17 16-17" /></>,
  <><path d="M13 111a51 51 0 0 1 102 0m-90 0a39 39 0 0 1 78 0m-67 0a28 28 0 0 1 56 0" strokeWidth="7" /><path d="M13 124h102" /></>,
  <><path d="M9 109 114 28m-91 93 103-78M6 90l81-64" strokeWidth="2" /><circle cx="76" cy="79" r="32" fill="currentColor" fillOpacity=".42" /></>,
];

export function BookCover({ book }: { book: Book }) {
  const code = [...book.isbn].reduce((hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0, 0);
  const tone = code % artwork.length;
  return <div className="cover-stage" aria-hidden="true">
    <div className={`book-cover cover-${tone}`}>
      <strong>{bookTitle(book)}</strong>
      <svg viewBox="0 0 132 136" fill="none" stroke="currentColor" strokeWidth="1.5">{artwork[tone]}</svg>
      {book.publisher && <small>{book.publisher}</small>}
    </div>
  </div>;
}

export function Availability({ count }: { count: number }) {
  return <span className={count ? 'stock in-stock' : 'stock out-of-stock'}>
    {count ? `${count} available` : 'Out of stock'}
  </span>;
}
