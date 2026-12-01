import { getRateLimitedFetch as getCoreFetch, type RateLimitedFetchOptions } from 'rate-limited-fetch';
import { detectAkeneoThrottle } from './akeneo';

export { akeneoBackoffMs, detectAkeneoThrottle } from './akeneo';
export { detect429, parseRetryAfter } from 'rate-limited-fetch';
export type { DetectThrottle, RateLimitedFetchOptions, ThrottleInfo, Throttled } from 'rate-limited-fetch';

/**
 * Returns a `fetch` that limits concurrency (`limit`), start rate (`throttle` per second)
 * and, on Akeneo rate limiting (HTTP 429), pauses every request of this instance and
 * retries the throttled one first, after `Retry-After` or an exponential backoff.
 */
export function getRateLimitedFetch(options: RateLimitedFetchOptions = {}): typeof fetch {
  return getCoreFetch({ ...options, detect: options.detect ?? detectAkeneoThrottle });
}
