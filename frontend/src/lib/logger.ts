import pino from 'pino';
import { headers } from 'next/headers';

// One pino instance for the whole server. JSON lines on stdout, which is what
// Vercel's log drain (and `next start` locally) collects.
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'campus-booking-web' },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export const CORRELATION_HEADER = 'x-correlation-id';

/**
 * Logger for the current request. The middleware puts x-correlation-id on every
 * incoming request, so each log line written through this child carries it.
 */
export function requestLogger(req?: Request) {
  const id = req?.headers.get(CORRELATION_HEADER) ?? safeHeaders()?.get(CORRELATION_HEADER) ?? 'none';
  return logger.child({ correlationId: id });
}

function safeHeaders() {
  try {
    return headers();
  } catch {
    return null; // called outside a request (e.g. at build time)
  }
}
