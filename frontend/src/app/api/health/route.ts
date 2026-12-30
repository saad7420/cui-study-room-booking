import { NextResponse, type NextRequest } from 'next/server';
import { API_BASE_URL } from '@/lib/config';
import { requestLogger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health
 * 200 { status: 'ok', ... dependencies: { api: 'up' } }       when healthy
 * 503 { status: 'degraded', ... dependencies: { api: 'down' } } when the API is down
 */
export async function GET(req: NextRequest) {
  const log = requestLogger(req);
  log.info({ method: 'GET', path: '/api/health' }, 'health check started');

  const started = Date.now();
  let api: 'up' | 'down' = 'down';
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
      headers: { 'x-correlation-id': req.headers.get('x-correlation-id') ?? '' },
    });
    api = res.ok ? 'up' : 'down';
  } catch {
    api = 'down';
  }
  const latencyMs = Date.now() - started;
  log.info({ dependency: 'api', state: api, latencyMs }, 'dependency checked');

  const healthy = api === 'up';
  const body = {
    status: healthy ? 'ok' : 'degraded',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    dependencies: { api },
  };
  log[healthy ? 'info' : 'error']({ statusCode: healthy ? 200 : 503 }, 'health check finished');
  return NextResponse.json(body, { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
