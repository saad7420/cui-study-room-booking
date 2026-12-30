import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { api } from './api';
import { requestLogger } from './logger';

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export const unauthorized = () => json({ error: { code: 'UNAUTHENTICATED', message: 'Please log in' } }, 401);
export const forbidden = () => json({ error: { code: 'FORBIDDEN', message: 'Staff only' } }, 403);

/** Session JWT of the caller (role + API access token), read on the server. */
export const sessionToken = (req: NextRequest) => getToken({ req, secret: process.env.NEXTAUTH_SECRET });

/** Forward a request to the Express API and pass its status + body back. */
export async function forward(req: NextRequest, path: string, init: RequestInit & { token?: string } = {}) {
  const log = requestLogger(req);
  const correlationId = req.headers.get('x-correlation-id') ?? undefined;
  const started = Date.now();
  log.info({ method: init.method ?? 'GET', upstream: path }, 'calling API');
  try {
    const res = await api(path, { ...init, correlationId, cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    log.info({ upstream: path, status: res.status, ms: Date.now() - started }, 'API responded');
    return json(body, res.status);
  } catch (err) {
    log.error({ upstream: path, err: (err as Error).message }, 'API unreachable');
    return json({ error: { code: 'API_DOWN', message: 'Booking API is not reachable' } }, 502);
  }
}
