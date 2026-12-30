import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getResourceFresh } from '@/lib/api';

// SSR (dynamic, not cached): availability can change at any moment, so every
// request fetches the room fresh from the API.
export const dynamic = 'force-dynamic';

type Props = { params: { id: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getResourceFresh(params.id).catch(() => null);
  return { title: r ? r.name : 'Room not found' };
}

export default async function ResourceDetailPage({ params }: Props) {
  const r = await getResourceFresh(params.id);
  if (!r) notFound(); // -> custom 404 (./not-found.tsx)

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <Link href="/resources" className="text-sm text-brand-700 hover:underline">← All study rooms</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">{r.name}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${r.available ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {r.available ? 'Available' : 'Unavailable'}
        </span>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div><dt className="text-sm text-slate-500">Building</dt><dd className="font-medium">{r.building || '—'}</dd></div>
        <div><dt className="text-sm text-slate-500">Floor</dt><dd className="font-medium">{r.floor ?? '—'}</dd></div>
        <div><dt className="text-sm text-slate-500">Capacity</dt><dd className="font-medium">{r.capacity}</dd></div>
      </dl>
      {r.description && <p className="mt-4 text-slate-700">{r.description}</p>}
      {r.amenities.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {r.amenities.map((a) => <li key={a} className="rounded bg-slate-100 px-2 py-1 text-sm">{a}</li>)}
        </ul>
      )}
      <Link href={`/dashboard?roomId=${r.id}`} className="mt-6 inline-block rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700">
        Book this room
      </Link>
      <p className="mt-3 text-xs text-slate-400">Rendered on the server at {new Date().toLocaleTimeString('en-GB')}</p>
    </article>
  );
}
