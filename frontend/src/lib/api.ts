import { API_BASE_URL } from './config';
import type { Resource, ResourcePage } from './types';

/** Thin wrapper around fetch for the Express API (server side). */
export async function api(path: string, init: RequestInit & { token?: string; correlationId?: string } = {}) {
  const { token, correlationId, headers, ...rest } = init;
  return fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(correlationId ? { 'x-correlation-id': correlationId } : {}),
      ...headers,
    },
  });
}

export function resourcesQuery(page = 1, limit = 6, q = '') {
  const p = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) p.set('q', q);
  return p.toString();
}

/** ISR fetch used by /resources (revalidated every 60 s). */
export async function getResourcesIsr(page = 1, limit = 6): Promise<ResourcePage | null> {
  try {
    const res = await api(`/resources?${resourcesQuery(page, limit)}`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return (await res.json()) as ResourcePage;
  } catch {
    return null; // API down at build time: the client component fetches instead
  }
}

/** SSR fetch used by /resources/[id] (never cached). Returns null on 404. */
export async function getResourceFresh(id: string): Promise<Resource | null> {
  const res = await api(`/resources/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API responded ${res.status}`);
  return ((await res.json()) as { data: Resource }).data;
}
