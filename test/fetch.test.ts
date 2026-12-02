import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRateLimitedFetch } from '../src/index';

// Queueing, pausing, retries and aborts are tested in rate-limited-fetch: these tests cover
// the Akeneo preset wired into it.
const PRODUCTS = 'https://my-pim.cloud.akeneo.com/api/rest/v1/products';
const JSON_HEADERS = { 'content-type': 'application/json' };

const tooMany = (retryAfter?: string) =>
  new Response('{"code":429,"message":"Too Many Requests"}', {
    status: 429,
    headers: retryAfter ? { 'Retry-After': retryAfter, ...JSON_HEADERS } : JSON_HEADERS,
  });

const ok = () => new Response('{"ok":true}', { headers: JSON_HEADERS });

/** Mock fetch that answers from a list of responses and records start times. */
function mockFetch(responses: (() => Response)[]) {
  const t0 = Date.now();
  const calls: number[] = [];
  const fn = vi.fn(async () => {
    calls.push(Date.now() - t0);
    const next = responses.shift();
    return next ? next() : ok();
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('makeRateLimitedFetch (Akeneo)', () => {
  it('waits Retry-After on 429 and retries', async () => {
    const m = mockFetch([() => tooMany('2')]);
    const onThrottle = vi.fn();
    const f = makeRateLimitedFetch({ fetch: m.fn, onThrottle });
    const p = f(PRODUCTS);
    await vi.advanceTimersByTimeAsync(2000);
    expect((await p).status).toBe(200);
    expect(m.calls).toEqual([0, 2000]);
    expect(onThrottle).toHaveBeenCalledWith({ url: PRODUCTS, attempt: 1, reason: '429', waitMs: 2000 });
  });

  it('backs off 1 s, 2 s, 4 s when Retry-After is missing', async () => {
    const m = mockFetch([tooMany, tooMany, tooMany]);
    const f = makeRateLimitedFetch({ fetch: m.fn });
    const p = f(PRODUCTS);
    await vi.advanceTimersByTimeAsync(7000);
    expect((await p).status).toBe(200);
    expect(m.calls).toEqual([0, 1000, 3000, 7000]);
  });

  it('uses a custom detector instead of the Akeneo one', async () => {
    const m = mockFetch([tooMany]);
    const detect = vi.fn(() => undefined);
    const f = makeRateLimitedFetch({ fetch: m.fn, detect });
    expect((await f(PRODUCTS)).status).toBe(429);
    expect(detect).toHaveBeenCalledTimes(1);
  });

  it('uses globalThis.fetch at call time when no fetch is given', async () => {
    const m = mockFetch([]);
    vi.stubGlobal('fetch', m.fn);
    try {
      expect((await makeRateLimitedFetch()(PRODUCTS)).status).toBe(200);
      expect(m.calls).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
