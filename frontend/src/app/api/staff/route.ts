import type { NextRequest } from 'next/server';
import { forbidden, forward, sessionToken, unauthorized } from '@/lib/route-helpers';
import { requestLogger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// GET /api/staff - all bookings, staff only.
// The role is checked here on the server as well: middleware is not enough.
export async function GET(req: NextRequest) {
  const t = await sessionToken(req);
  if (!t?.accessToken) return unauthorized();
  if (t.role !== 'staff' && t.role !== 'admin') {
    requestLogger(req).warn({ role: t.role }, 'non-staff user tried /api/staff');
    return forbidden();
  }
  return forward(req, '/bookings', { token: t.accessToken });
}
