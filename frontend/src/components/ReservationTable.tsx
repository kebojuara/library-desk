import type { Reservation, ReservationStatus } from '../api';

export const statusLabels: Record<ReservationStatus, string> = {
  ACTIVE: 'Active', CANCELLED: 'Cancelled', LEGACY: 'Unassigned', LEGACY_CLOSED: 'Legacy closed',
};

const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function ReservationTable({ rows, titles, showMember, onAction }: {
  rows: Reservation[];
  titles: Map<string, string>;
  showMember?: boolean;
  onAction?: (row: Reservation) => void;
}) {
  return <table className="register-table">
    <caption className="sr-only">Reservations</caption>
    <thead><tr>
      <th scope="col">Title</th>
      {showMember && <th scope="col">Member</th>}
      <th scope="col">Reserved</th>
      <th scope="col">Copies</th>
      <th scope="col">Status</th>
      {onAction && <th scope="col">Action</th>}
    </tr></thead>
    <tbody>{rows.map(row => {
      const title = row.isbn ? titles.get(row.isbn) ?? row.isbn : 'Unknown title';
      const active = row.status === 'ACTIVE' || (showMember && row.status === 'LEGACY');
      const verb = row.status === 'LEGACY' ? 'Close record' : 'Cancel';
      return <tr key={row.bookingId}>
        <th scope="row"><span>{title}</span>{row.isbn && row.isbn !== title && <small>{row.isbn}</small>}</th>
        {showMember && <td data-label="Member">{row.memberName || 'Unassigned'}</td>}
        <td data-label="Reserved">{row.bookingDate ? date.format(new Date(row.bookingDate)) : 'Date unavailable'}</td>
        <td data-label="Copies" className="tabular-nums">{row.quantity ?? 'Unknown'}</td>
        <td data-label="Status"><span className={`record-status status-${row.status.toLowerCase()}`}>
          {statusLabels[row.status]}
        </span></td>
        {onAction && <td>{active && <button type="button" className="button"
          aria-label={`${verb}: ${title}`} onClick={() => onAction(row)}>{verb}</button>}</td>}
      </tr>;
    })}</tbody>
  </table>;
}
