import { makeRateLimitedFetch as makeCoreFetch, type RateLimitedFetchOptions } from 'rate-limited-fetch';
import { detectAkeneoThrottle } from './akeneo';

export { akeneoBackoffMs, detectAkeneoThrottle } from './akeneo';
export { detect429, parseRetryAfter } from 'rate-limited-fetch';
export type { DetectThrottle, RateLimitedFetchOptions, ThrottleInfo, Throttled } from 'rate-limited-fetch';

/**
 * Makes a new `fetch` that limits concurrency (`limit`), start rate (`throttle` per second)
 * and, on Akeneo rate limiting (HTTP 429), pauses every request of this instance and
 * retries the throttled one first, after `Retry-After` or an exponential backoff.
 * Every call makes an independent instance: queue, throttle window and pause are never shared.
 */
export function makeRateLimitedFetch(options: RateLimitedFetchOptions = {}): typeof fetch {
  return makeCoreFetch({ ...options, detect: options.detect ?? detectAkeneoThrottle });
}
