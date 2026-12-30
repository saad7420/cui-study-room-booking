import Link from 'next/link';
import AuthStatus from './auth-status';

// Server Component. The session-dependent part (AuthStatus) is a small Client
// Component so that the shared layout does not force every page to be dynamic.
export default function Nav() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3" aria-label="Main">
        <Link href="/" className="text-lg font-bold text-brand-700">
          CUI Study Rooms
        </Link>
        <Link href="/resources" className="text-slate-700 hover:text-brand-700">Study rooms</Link>
        <Link href="/dashboard" className="text-slate-700 hover:text-brand-700">My bookings</Link>
        <Link href="/staff" className="text-slate-700 hover:text-brand-700">Staff</Link>
        <div className="ml-auto">
          <AuthStatus />
        </div>
      </nav>
    </header>
  );
}
