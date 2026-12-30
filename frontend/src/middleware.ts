import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

const CORRELATION_HEADER = 'x-correlation-id';

/**
 * 1) Correlation ID: read x-correlation-id from the request or create one, pass
 *    it on to the route handler (request header) and back to the caller
 *    (response header). Route handlers log through a pino child logger bound
 *    to this ID, so every log line of the request contains it.
 * 2) Auth: /dashboard needs a signed-in user, /staff needs the staff role.
 *    (The staff page and /api/staff check the role again on the server.)
 */
export async function middleware(req: NextRequest) {
  const correlationId = req.headers.get(CORRELATION_HEADER) || crypto.randomUUID();
  const { pathname, search } = req.nextUrl;

  const needsLogin = pathname.startsWith('/dashboard') || pathname.startsWith('/staff');
  if (needsLogin) {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    if (!token) {
      const url = new URL('/login', req.url);
      url.searchParams.set('callbackUrl', pathname + search);
      return withId(NextResponse.redirect(url), correlationId);
    }
    if (pathname.startsWith('/staff') && token.role !== 'staff' && token.role !== 'admin') {
      return withId(NextResponse.redirect(new URL('/forbidden', req.url)), correlationId);
    }
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(CORRELATION_HEADER, correlationId);
  return withId(NextResponse.next({ request: { headers: requestHeaders } }), correlationId);
}

function withId(res: NextResponse, id: string) {
  res.headers.set(CORRELATION_HEADER, id);
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)'],
};
