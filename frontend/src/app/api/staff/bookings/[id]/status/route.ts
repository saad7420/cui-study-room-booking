import type { NextRequest } from 'next/server';
import { forbidden, forward, sessionToken, unauthorized } from '@/lib/route-helpers';

export const dynamic = 'force-dynamic';

// PATCH /api/staff/bookings/:id/status - staff only, forward-only change
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const t = await sessionToken(req);
  if (!t?.accessToken) return unauthorized();
  if (t.role !== 'staff' && t.role !== 'admin') return forbidden();
  const body = await req.text();
  return forward(req, `/bookings/${encodeURIComponent(params.id)}/status`, {
    method: 'PATCH', body, token: t.accessToken,
  });
}
