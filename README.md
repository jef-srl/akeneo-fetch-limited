# akeneo-fetch-limited

[![npm](https://img.shields.io/npm/v/akeneo-fetch-limited)](https://www.npmjs.com/package/akeneo-fetch-limited)
[![CI](https://github.com/jef-srl/akeneo-fetch-limited/actions/workflows/ci.yml/badge.svg)](https://github.com/jef-srl/akeneo-fetch-limited/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/akeneo-fetch-limited)](LICENSE)

A tiny rate-limited `fetch` for the Akeneo Cloud (SaaS) REST and GraphQL APIs. It is an Akeneo preset of [`rate-limited-fetch`](https://www.npmjs.com/package/rate-limited-fetch), its only dependency, and weighs about 1 KB min+gzip together with it. It runs in Node ≥ 18, in browsers and in browser extensions (MV3 service workers and content scripts).

- **`limit`** caps how many requests run at the same time, like p-limit.
- **`throttle`** caps how many requests start per second, like p-throttle with `interval: 1000`.
- **HTTP 429**: pauses **every** request of the instance, then retries the throttled request first. It waits for `Retry-After` when Akeneo sends it. Otherwise it backs off exponentially (1 s, 2 s, 4 s, … up to 30 s, plus up to 10% jitter), as [Akeneo recommends](https://api.akeneo.com/documentation/good-practices.html).

## Install

```sh
npm install akeneo-fetch-limited
# or
pnpm add akeneo-fetch-limited
```

## Usage

```ts
import { getRateLimitedFetch } from 'akeneo-fetch-limited';

const akeneoFetch = getRateLimitedFetch({ limit: 4 });

const res = await akeneoFetch('https://my-pim.cloud.akeneo.com/api/rest/v1/products?limit=100', {
  headers: { Authorization: `Bearer ${accessToken}` },
});
```

The returned function is `typeof fetch`, so you can pass it to any client that accepts a custom fetch.

There are no default limits, because they depend on how you share the PIM. At the time of writing, Akeneo Cloud allows 4 concurrent calls per connection, 10 per PIM instance and 100 requests per second per instance, and 500 requests every 10 s on the GraphQL API. Check the [Akeneo documentation](https://api.akeneo.com/documentation/good-practices.html) and set `limit` and `throttle` accordingly.

## Options

| Option                | Default            | Description                                                                                                              |
| --------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `limit`               | unlimited          | Max concurrent requests                                                                                                  |
| `throttle`            | unlimited          | Max requests started per second                                                                                          |
| `fetch`               | `globalThis.fetch` | fetch implementation, resolved on every call                                                                             |
| `maxRetries`          | `5`                | Retries after a 429. When they run out, the last 429 response is returned without throwing                               |
| `defaultRetryAfterMs` | `1000`             | Wait used when `Retry-After` is `0`                                                                                      |
| `detect`              | Akeneo detector    | Custom rate limit detector, as in [`rate-limited-fetch`](https://github.com/jef-srl/rate-limited-fetch#custom-detectors) |
| `onThrottle`          | —                  | `({ url, attempt, waitMs, reason }) => void`, called before each retry                                                   |

## How it works

- Each call to `getRateLimitedFetch` creates its own queue. Share one instance per PIM connection, because Akeneo applies its concurrency limit per connection.
- When a limit is hit, the pause is set before the request releases its slot, so no queued request slips through. In-flight requests can extend the pause but never shorten it.
- The request body is cloned on every attempt, so POST and PATCH requests are retried correctly.
- Only 429 is retried. Akeneo also lists 408 and 5xx as retryable, but retrying them is not always safe (creations are not idempotent), so they are returned to the caller. Wrap `detectAkeneoThrottle` in your own `detect` to retry them.
- An `AbortSignal` that fires while the request is queued removes it from the queue and rejects with `signal.reason`.
- Network errors are passed to the caller and never retried.
- `detectAkeneoThrottle(res, req, attempt)` and `akeneoBackoffMs(attempt)` are exported, together with `detect429` and `parseRetryAfter` from `rate-limited-fetch`.

## Development

Requires Node ≥ 22 and pnpm.

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test:coverage   # 100% coverage enforced
pnpm build && pnpm size && pnpm smoke               # tsdown → dist/, ≤ 1.5 KB gzip, runtime smoke test
```

To release, run `pnpm release` ([release-it](https://github.com/release-it/release-it)). It bumps the version, updates `CHANGELOG.md`, then tags and pushes. The tag triggers the GitHub Actions workflow that publishes to npm with provenance and creates the GitHub release. See [CLAUDE.md](CLAUDE.md#release).

## License

[MIT](LICENSE) © JEF S.r.l.
