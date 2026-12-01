import { afterEach, describe, expect, it, vi } from 'vitest';
import { akeneoBackoffMs, detectAkeneoThrottle } from '../src/akeneo';

const req = new Request('https://my-pim.cloud.akeneo.com/api/rest/v1/products');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('akeneoBackoffMs', () => {
  it('doubles from 1 s and stops at 30 s', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect([1, 2, 3, 4, 5, 6, 7, 10].map(akeneoBackoffMs)).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000,
    ]);
  });

  it('adds up to 10% jitter', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(akeneoBackoffMs(1)).toBe(1050);
    expect(akeneoBackoffMs(10)).toBe(31500);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    expect(akeneoBackoffMs(1)).toBeLessThanOrEqual(1100);
  });
});

describe('detectAkeneoThrottle', () => {
  it('waits for Retry-After when present', () => {
    const res = new Response('', { status: 429, headers: { 'Retry-After': '3' } });
    expect(detectAkeneoThrottle(res, req, 4)).toEqual({ reason: '429', waitMs: 3000 });
  });

  it('backs off exponentially without Retry-After', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const res = () => new Response('', { status: 429 });
    expect(detectAkeneoThrottle(res(), req, 1)).toEqual({ reason: '429', waitMs: 1000 });
    expect(detectAkeneoThrottle(res(), req, 3)).toEqual({ reason: '429', waitMs: 4000 });
    const invalid = new Response('', { status: 429, headers: { 'Retry-After': 'soon' } });
    expect(detectAkeneoThrottle(invalid, req, 2)).toEqual({ reason: '429', waitMs: 2000 });
  });

  it('ignores other statuses, retryable ones included', () => {
    for (const status of [200, 408, 500, 503]) {
      expect(detectAkeneoThrottle(new Response('', { status }), req, 1)).toBeUndefined();
    }
  });
});
