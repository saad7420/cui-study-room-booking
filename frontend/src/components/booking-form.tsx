'use client';

import { useState, type FormEvent } from 'react';
import type { NewBooking, Resource } from '@/lib/types';

export interface BookingFormProps {
  resources: Pick<Resource, 'id' | 'name'>[];
  defaultRoomId?: string;
  onSubmit: (booking: NewBooking) => void;
  isPending?: boolean;
  /** Message returned by the API (e.g. the 409 "Time slot overlaps…" message) */
  apiError?: { status: number; message: string; detail?: string } | null;
}

type Errors = Partial<Record<'roomId' | 'date' | 'startTime' | 'endTime', string>>;

export function validate(v: { roomId: string; date: string; start: string; end: string }): Errors {
  const e: Errors = {};
  if (!v.roomId) e.roomId = 'Please choose a study room.';
  if (!v.date) e.date = 'Please choose a date.';
  if (!v.start) e.startTime = 'Start time is required.';
  if (!v.end) e.endTime = 'End time is required.';
  if (v.start && v.end && v.end <= v.start) e.endTime = 'End time must be after the start time.';
  return e;
}

export default function BookingForm({ resources, defaultRoomId = '', onSubmit, isPending, apiError }: BookingFormProps) {
  const [roomId, setRoomId] = useState(defaultRoomId);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    const e = validate({ roomId, date, start, end });
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({
      roomId,
      startTime: new Date(`${date}T${start}`).toISOString(),
      endTime: new Date(`${date}T${end}`).toISOString(),
      purpose: purpose.trim() || undefined,
    });
  }

  const field = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand-600 focus:outline-none';
  const err = (k: keyof Errors) =>
    errors[k] ? <p id={`${k}-error`} className="mt-1 text-sm text-red-700">{errors[k]}</p> : null;

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Create booking" className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Book a study room</h2>

      {apiError && (
        <div role="alert" className="rounded-md border-l-4 border-red-600 bg-red-50 p-3 text-red-900">
          <p className="font-semibold">
            {apiError.status === 409 ? 'Booking conflict' : 'Booking failed'} ({apiError.status})
          </p>
          <p>{apiError.message}</p>
          {apiError.detail && <p className="mt-1 text-sm">{apiError.detail}</p>}
        </div>
      )}

      <div>
        <label htmlFor="roomId" className="block text-sm font-medium">Study room</label>
        <select id="roomId" value={roomId} onChange={(e) => setRoomId(e.target.value)} className={field}
          aria-invalid={!!errors.roomId} aria-describedby={errors.roomId ? 'roomId-error' : undefined}>
          <option value="">— Choose a room —</option>
          {resources.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        {err('roomId')}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label htmlFor="date" className="block text-sm font-medium">Date</label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} aria-invalid={!!errors.date} />
          {err('date')}
        </div>
        <div>
          <label htmlFor="startTime" className="block text-sm font-medium">Start time</label>
          <input id="startTime" type="time" value={start} onChange={(e) => setStart(e.target.value)} className={field} aria-invalid={!!errors.startTime} />
          {err('startTime')}
        </div>
        <div>
          <label htmlFor="endTime" className="block text-sm font-medium">End time</label>
          <input id="endTime" type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={field} aria-invalid={!!errors.endTime} />
          {err('endTime')}
        </div>
      </div>

      <div>
        <label htmlFor="purpose" className="block text-sm font-medium">Purpose (optional)</label>
        <input id="purpose" type="text" maxLength={200} value={purpose} onChange={(e) => setPurpose(e.target.value)} className={field} placeholder="e.g. FYP group meeting" />
      </div>

      <button type="submit" disabled={isPending}
        className="rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
        {isPending ? 'Booking…' : 'Book room'}
      </button>
    </form>
  );
}
