import type { Metadata } from 'next';
import ResourceBrowser from '@/components/resource-browser';
import { getResourcesIsr } from '@/lib/api';

export const metadata: Metadata = { title: 'Study rooms' };

// ISR: the catalogue changes rarely, so the first page is pre-rendered and
// regenerated in the background at most every 60 seconds.
export const revalidate = 60;

export default async function ResourcesPage() {
  const initial = await getResourcesIsr(1, 6);
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Study rooms</h1>
      <p className="mb-6 text-slate-600">All study rooms that are open for booking.</p>
      <ResourceBrowser initial={initial} />
    </div>
  );
}
