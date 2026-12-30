'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { BookingStatus } from '@/lib/types';

// Forward-only transitions (same rule as the API)
const NEXT: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export default function StaffActions({ id, status }: { id: string; status: BookingStatus }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function change(next: BookingStatus) {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/staff/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body?.error?.message ?? `Failed (${res.status})`);
      return;
    }
    router.refresh();
  }

  if (!NEXT[status].length) return <span className="text-xs text-slate-400">—</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {NEXT[status].map((n) => (
        <button key={n} disabled={busy} onClick={() => change(n)}
          className={`rounded px-2 py-1 text-xs font-medium text-white disabled:opacity-50 ${n === 'cancelled' ? 'bg-red-600' : 'bg-brand-600'}`}>
          {n === 'confirmed' ? 'Confirm' : n === 'completed' ? 'Complete' : 'Cancel'}
        </button>
      ))}
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
