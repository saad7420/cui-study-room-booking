'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import ResourceCard from './resource-card';
import type { ResourcePage } from '@/lib/types';

const LIMIT = 6;

async function fetchPage(page: number, q: string): Promise<ResourcePage> {
  const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
  if (q) p.set('q', q);
  const res = await fetch(`/api/resources?${p}`);
  if (!res.ok) throw new Error('Could not load study rooms');
  return res.json();
}

/** Search + pagination. Page 1 with no search comes pre-rendered from ISR. */
export default function ResourceBrowser({ initial }: { initial: ResourcePage | null }) {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  // debounce the search box
  useEffect(() => {
    const next = input.trim();
    if (next === q) return; // nothing changed: keep the current page
    const t = setTimeout(() => {
      setQ(next);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [input, q]);

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['resources', page, q],
    queryFn: () => fetchPage(page, q),
    initialData: page === 1 && q === '' && initial ? initial : undefined,
    placeholderData: keepPreviousData,
  });

  return (
    <section>
      <label htmlFor="search" className="sr-only">Search study rooms</label>
      <input
        id="search"
        type="search"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Search by name, building or amenity…"
        className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand-600 focus:outline-none"
      />

      {isLoading && <p className="mt-6 text-slate-500">Loading study rooms…</p>}
      {isError && <p role="alert" className="mt-6 text-red-700">Could not load study rooms. Try again later.</p>}

      {data && (
        <>
          <p className="mt-4 text-sm text-slate-500">
            {data.meta.total} room{data.meta.total === 1 ? '' : 's'} found {isFetching && '· updating…'}
          </p>
          {data.data.length === 0 ? (
            <p className="mt-6 text-slate-600">No study rooms match “{q}”.</p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.data.map((r) => <ResourceCard key={r.id} resource={r} />)}
            </div>
          )}
          <div className="mt-6 flex items-center justify-center gap-4" aria-label="Pagination">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
            >
              ← Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {data.meta.page} of {data.meta.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(data.meta.totalPages, p + 1))}
              disabled={page >= data.meta.totalPages}
              className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </>
      )}
    </section>
  );
}
