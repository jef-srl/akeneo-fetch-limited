import { parseRetryAfter, type Throttled } from 'rate-limited-fetch';

const BASE_MS = 1000;
const MAX_MS = 30000;

/**
 * Wait used when Akeneo sends no `Retry-After`: 1 s, 2 s, 4 s, ... (at most 30 s) for attempt
 * 1, 2, 3, ..., plus up to 10% random jitter, as recommended by Akeneo.
 */
export function akeneoBackoffMs(attempt: number): number {
  return Math.ceil(Math.min(BASE_MS * 2 ** (attempt - 1), MAX_MS) * (1 + Math.random() * 0.1));
}

/**
 * Detector for the Akeneo Cloud REST and GraphQL APIs: HTTP 429, waiting for `Retry-After`
 * (seconds) when present, otherwise backing off exponentially. Never reads the body.
 */
export const detectAkeneoThrottle = (res: Response, _req: Request, attempt: number): Throttled | undefined =>
  res.status === 429
    ? { reason: '429', waitMs: parseRetryAfter(res.headers.get('retry-after')) ?? akeneoBackoffMs(attempt) }
    : undefined;
