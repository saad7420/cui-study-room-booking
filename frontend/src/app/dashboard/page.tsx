import type { Metadata } from 'next';
import { Suspense } from 'react';
import DashboardClient from '@/components/dashboard-client';

export const metadata: Metadata = { title: 'My bookings' };

// Client Component (CSR): the page shell is static; the user's bookings are
// fetched in the browser by TanStack Query inside DashboardClient, which also
// runs the booking mutation. Access is protected by middleware (-> /login).
export default function DashboardPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">My bookings</h1>
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <DashboardClient />
      </Suspense>
    </div>
  );
}
