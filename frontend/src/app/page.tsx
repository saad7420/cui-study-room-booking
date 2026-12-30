import Link from 'next/link';

// SSG: the landing page has no per-request data, so it is built once.
export const dynamic = 'force-static';

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-xl bg-gradient-to-br from-brand-700 to-brand-900 px-6 py-12 text-white sm:px-10">
        <h1 className="text-3xl font-bold sm:text-4xl">Campus Resource Booking Service</h1>
        <p className="mt-3 max-w-2xl text-brand-100">
          Find a quiet study room on campus and book a time slot in seconds. If someone already holds that slot,
          you will be told straight away, so no two groups ever turn up to the same room.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/resources" className="rounded-md bg-white px-4 py-2 font-medium text-brand-700 hover:bg-brand-50">
            Browse study rooms
          </Link>
          <Link href="/dashboard" className="rounded-md border border-white/60 px-4 py-2 font-medium hover:bg-white/10">
            My bookings
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ['1. Pick a room', 'Search the catalogue by name, building or amenity.', '/resources'],
          ['2. Book a slot', 'Choose a date and time. Overlapping slots are rejected.', '/dashboard'],
          ['3. Staff approve', 'Staff confirm, complete or cancel bookings.', '/staff'],
        ].map(([title, text, href]) => (
          <Link key={title} href={href} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-600">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
