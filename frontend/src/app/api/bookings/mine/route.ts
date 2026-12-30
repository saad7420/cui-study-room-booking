import type { NextRequest } from 'next/server';
import { forward, sessionToken, unauthorized } from '@/lib/route-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const t = await sessionToken(req);
  if (!t?.accessToken) return unauthorized();
  return forward(req, '/bookings/mine', { token: t.accessToken });
}
