'use client';

import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';

export default function AuthStatus() {
  const { data, status } = useSession();
  if (status === 'loading') return <span className="text-sm text-slate-400">…</span>;
  if (!data) {
    return (
      <Link href="/login" className="rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-slate-600">
        {data.user.name} <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs uppercase">{data.user.role}</span>
      </span>
      <button onClick={() => signOut({ callbackUrl: '/' })} className="text-brand-700 hover:underline">
        Log out
      </button>
    </div>
  );
}
