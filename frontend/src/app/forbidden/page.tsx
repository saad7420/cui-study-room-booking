import Link from 'next/link';

export const dynamic = 'force-static';

export default function ForbiddenPage() {
  return (
    <div role="alert" className="rounded-lg bg-red-50 p-8 text-center text-red-800">
      <h1 className="text-2xl font-semibold">403 · Staff only</h1>
      <p className="mt-2">Your account does not have the staff role.</p>
      <Link href="/dashboard" className="mt-4 inline-block underline">Go to my bookings</Link>
    </div>
  );
}
