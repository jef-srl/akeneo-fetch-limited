// Runtime smoke test of the built package with its only dependency (rate-limited-fetch): runs on
// every supported Node version (>= 18), including those the dev tooling no longer supports.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';

const esm = await import('../dist/index.js');
const cjs = createRequire(import.meta.url)('../dist/index.cjs');

for (const [format, { makeRateLimitedFetch }] of [
  ['esm', esm],
  ['cjs', cjs],
]) {
  let calls = 0;
  const server = createServer((req, res) => {
    calls++;
    if (calls === 1) {
      res.writeHead(429, { 'Retry-After': '0.2' }).end();
    } else if (calls === 2) {
      // No Retry-After: exponential backoff, 2 s (+ up to 10%) for the second attempt
      res.writeHead(429).end();
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const throttled = [];
    const f = makeRateLimitedFetch({ limit: 2, onThrottle: (i) => throttled.push(i) });
    const started = Date.now();
    const res = await f(`http://127.0.0.1:${port}/api/rest/v1/products`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(calls, 3);
    assert.equal(throttled[0].waitMs, 200);
    assert.ok(throttled[1].waitMs >= 2000 && throttled[1].waitMs <= 2200, 'exponential backoff');
    assert.ok(Date.now() - started >= 2190, 'waited for Retry-After and the backoff');
    console.log(`smoke ${format}: ok (node ${process.version})`);
  } finally {
    server.close();
  }
}
