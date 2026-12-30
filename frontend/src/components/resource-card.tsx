import Link from 'next/link';
import type { Resource } from '@/lib/types';

export default function ResourceCard({ resource }: { resource: Resource }) {
  const r = resource;
  return (
    <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-label={r.name}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900">
          <Link href={`/resources/${r.id}`} className="hover:text-brand-700">{r.name}</Link>
        </h3>
        <span
          data-testid="availability"
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
            r.available ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}
        >
          {r.available ? 'Available' : 'Unavailable'}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {r.building}
        {r.floor !== null ? ` · Floor ${r.floor}` : ''}
      </p>
      <p className="mt-2 text-sm text-slate-700">Seats {r.capacity} {r.capacity === 1 ? 'person' : 'people'}</p>
      {r.amenities.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1">
          {r.amenities.map((a) => (
            <li key={a} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{a}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
