import type { Metadata } from 'next';
import Link from 'next/link';
import StaffActions from '@/components/staff-actions';
import { fmt } from '@/components/booking-list';
import { api } from '@/lib/api';
import { getAccessToken, getSession } from '@/lib/auth';
import { requestLogger } from '@/lib/logger';
import type { Booking } from '@/lib/types';

export const metadata: Metadata = { title: 'Staff' };

// SSR (dynamic): staff data is per-user and must always be fresh.
export const dynamic = 'force-dynamic';

export default async function StaffPage() {
  // Role is checked AGAIN on the server: middleware alone is not trusted.
  const session = await getSession();
  if (!session || (session.user.role !== 'staff' && session.user.role !== 'admin')) {
    requestLogger().warn({ role: session?.user.role ?? null }, 'staff page denied');
    return (
      <div role="alert" className="rounded-lg bg-red-50 p-6 text-red-800">
        <h1 className="text-xl font-semibold">403 · Staff only</h1>
        <p className="mt-1">You need a staff account to see this page. <Link href="/login" className="underline">Log in</Link></p>
      </div>
    );
  }

  const token = await getAccessToken();
  const res = await api('/bookings', { token: token ?? undefined, cache: 'no-store' });
  const bookings: Booking[] = res.ok ? (await res.json()).bookings : [];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Staff · all bookings</h1>
      <p className="mb-6 text-slate-600">Move bookings forward: pending → confirmed → completed, or cancel.</p>
      {!res.ok && <p role="alert" className="text-red-700">Could not load bookings ({res.status}).</p>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr><th className="p-3">Room</th><th className="p-3">Student</th><th className="p-3">When</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="p-3">{b.roomName}</td>
                <td className="p-3">{b.userName}</td>
                <td className="p-3">{fmt(b.startTime)}</td>
                <td className="p-3">{b.status}</td>
                <td className="p-3"><StaffActions id={b.id} status={b.status} /></td>
              </tr>
            ))}
            {!bookings.length && <tr><td colSpan={5} className="p-3 text-slate-500">No bookings yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
