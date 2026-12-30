import type { NextRequest } from 'next/server';
import { forward, sessionToken, unauthorized } from '@/lib/route-helpers';

export const dynamic = 'force-dynamic';

// POST /api/bookings -> POST {API}/api/v1/bookings with the user's token.
// The API returns 201, 409 (time slot overlaps) or 422 (invalid).
export async function POST(req: NextRequest) {
  const t = await sessionToken(req);
  if (!t?.accessToken) return unauthorized();
  const body = await req.text();
  return forward(req, '/bookings', { method: 'POST', body, token: t.accessToken });
}
