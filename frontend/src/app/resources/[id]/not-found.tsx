import Link from 'next/link';

export default function RoomNotFound() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-10 text-center shadow-sm">
      <p className="text-5xl font-bold text-brand-700">404</p>
      <h1 className="mt-3 text-xl font-semibold">Study room not found</h1>
      <p className="mt-2 text-slate-600">There is no study room with this id. It may have been removed or closed.</p>
      <Link href="/resources" className="mt-6 inline-block rounded-md bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">
        Back to all study rooms
      </Link>
    </div>
  );
}
