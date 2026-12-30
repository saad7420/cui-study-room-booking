import type { Booking } from '@/lib/types';

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-green-100 text-green-800',
  completed: 'bg-slate-200 text-slate-700',
  cancelled: 'bg-red-100 text-red-800',
};

export const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function BookingList({ bookings }: { bookings: Booking[] }) {
  if (!bookings.length) return <p className="text-slate-600">You have no bookings yet.</p>;
  return (
    <ul aria-label="My bookings" className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {bookings.map((b) => (
        <li key={b.id} data-testid="booking-item" className={`flex flex-wrap items-center justify-between gap-2 p-4 ${b.optimistic ? 'opacity-60' : ''}`}>
          <div>
            <p className="font-medium">{b.roomName}</p>
            <p className="text-sm text-slate-600">
              {fmt(b.startTime)} → {new Date(b.endTime).toLocaleTimeString('en-GB', { timeStyle: 'short' })}
              {b.purpose ? ` · ${b.purpose}` : ''}
            </p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[b.status] ?? ''}`}>
            {b.optimistic ? 'saving…' : b.status}
          </span>
        </li>
      ))}
    </ul>
  );
}
