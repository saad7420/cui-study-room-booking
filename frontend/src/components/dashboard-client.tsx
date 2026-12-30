'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import BookingForm from './booking-form';
import BookingList, { fmt } from './booking-list';
import type { ApiErrorBody, Booking, NewBooking, ResourcePage } from '@/lib/types';

const MINE = ['bookings', 'mine'] as const;

class ApiError extends Error {
  constructor(public status: number, message: string, public detail?: string) {
    super(message);
  }
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (body as ApiErrorBody).error;
    const c = e?.conflict;
    throw new ApiError(
      res.status,
      e?.message ?? `Request failed (${res.status})`,
      c ? `Already booked: ${fmt(c.startTime)} – ${new Date(c.endTime).toLocaleTimeString('en-GB', { timeStyle: 'short' })}` : undefined,
    );
  }
  return body as T;
}

export default function DashboardClient() {
  const defaultRoomId = useSearchParams().get('roomId') ?? undefined;
  const qc = useQueryClient();
  const { data: session } = useSession();
  const [apiError, setApiError] = useState<{ status: number; message: string; detail?: string } | null>(null);

  // (1) the user's bookings, loaded with TanStack Query
  const bookings = useQuery({
    queryKey: MINE,
    queryFn: () => getJson<{ data: Booking[] }>('/api/bookings/mine').then((r) => r.data),
  });

  // rooms for the <select>
  const rooms = useQuery({
    queryKey: ['resources', 'all'],
    queryFn: () => getJson<ResourcePage>('/api/resources?limit=50').then((r) => r.data),
  });

  // (2) create a booking with an optimistic update + rollback
  const create = useMutation({
    mutationFn: (b: NewBooking) =>
      getJson<{ booking: Booking }>('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      }).then((r) => r.booking),
    onMutate: async (b) => {
      setApiError(null);
      await qc.cancelQueries({ queryKey: MINE });
      const previous = qc.getQueryData<Booking[]>(MINE);
      const roomName = rooms.data?.find((r) => r.id === b.roomId)?.name ?? 'Study room';
      const temp: Booking = { id: `temp-${Date.now()}`, ...b, roomName, status: 'pending', optimistic: true };
      qc.setQueryData<Booking[]>(MINE, (old = []) => [temp, ...old]);
      return { previous, tempId: temp.id };
    },
    onError: (err, _b, ctx) => {
      qc.setQueryData(MINE, ctx?.previous); // roll back
      const e = err as ApiError;
      setApiError({ status: e.status ?? 0, message: e.message, detail: e.detail });
    },
    onSuccess: (saved, _b, ctx) => {
      qc.setQueryData<Booking[]>(MINE, (old = []) => old.map((x) => (x.id === ctx?.tempId ? saved : x)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: MINE }),
  });

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <BookingForm
          key={defaultRoomId}
          resources={rooms.data ?? []}
          defaultRoomId={defaultRoomId}
          onSubmit={(b) => create.mutate(b)}
          isPending={create.isPending}
          apiError={apiError}
        />
      </div>

      <section className="lg:col-span-3" aria-labelledby="mine-heading">
        <h2 id="mine-heading" className="mb-3 text-lg font-semibold">
          {session?.user.name ? `${session.user.name}'s bookings` : 'My bookings'}
        </h2>
        {bookings.isLoading && <p className="text-slate-500" role="status">Loading your bookings…</p>}
        {bookings.isError && (
          <div role="alert" className="rounded-md bg-red-50 p-3 text-red-800">
            Could not load your bookings: {(bookings.error as Error).message}
            <button onClick={() => bookings.refetch()} className="ml-3 underline">Retry</button>
          </div>
        )}
        {bookings.data && <BookingList bookings={bookings.data} />}
      </section>
    </div>
  );
}
