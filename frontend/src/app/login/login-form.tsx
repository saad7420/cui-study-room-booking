'use client';

import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export default function LoginForm() {
  const params = useSearchParams();
  const callbackUrl = params.get('callbackUrl') || '/dashboard';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!username || !password) return setError('Enter your username and password.');
    setBusy(true);
    setError('');
    const res = await signIn('credentials', { username, password, redirect: false });
    setBusy(false);
    if (!res || res.error) return setError('Wrong username or password.');
    // Full navigation (not router.push): the client router may hold a prefetched
    // copy of /dashboard from before login, which was a redirect to /login.
    window.location.assign(callbackUrl.startsWith('/') ? callbackUrl : '/dashboard');
  }

  const field = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand-600 focus:outline-none';
  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm" noValidate>
      {error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">{error}</p>}
      <div>
        <label htmlFor="username" className="block text-sm font-medium">Username</label>
        <input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">Password</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </div>
      <button type="submit" disabled={busy} className="w-full rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-60">
        {busy ? 'Signing in…' : 'Log in'}
      </button>
    </form>
  );
}
