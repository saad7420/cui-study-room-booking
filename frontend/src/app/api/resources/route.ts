import type { NextRequest } from 'next/server';
import { forward } from '@/lib/route-helpers';

export const dynamic = 'force-dynamic';

// Public proxy used by the search/pagination Client Component, so the browser
// never needs to know the API base URL.
export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams;
  const p = new URLSearchParams();
  for (const k of ['page', 'limit', 'q']) if (src.get(k)) p.set(k, src.get(k)!);
  return forward(req, `/resources?${p}`);
}
