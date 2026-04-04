# flagforge-node — Design Spec

**Date:** 2026-04-04
**Repository:** `~/Projects/misc/flagforge-node`
**Published to:** npm
**Requires:** Node.js 18+

---

## Overview

A vanilla Node.js client library for consuming FlagForge feature flags. Read-only — no flag management. Zero external dependencies, uses native `fetch` (Node 18+). Works in any Node.js environment (Express, Fastify, plain scripts, etc.).

**Prerequisite:** Requires `POST /api/evaluate/all` endpoint on the FlagForge server (see flagforge server spec).

---

## Project Structure

```
flagforge-node/
├── src/
│   ├── client.ts            — FlagForgeClient class
│   └── index.ts             — public exports
├── test/
│   └── client.test.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## Client API

```typescript
import { FlagForgeClient } from 'flagforge-node';

const client = new FlagForgeClient({
  host:    'https://flagforge.myapp.com',
  apiKey:  'ff_xxxx',
  timeout: 5000,  // ms, optional — default: 5000
});

// Single flag — throws FlagForgeError on error
const enabled = await client.isEnabled('new-dashboard', {
  userId:     'user-123',
  attributes: { plan: 'premium' },
});

// Single flag — returns false on error (no exception)
const enabled = await client.isEnabledSafe('new-dashboard', {
  userId: 'user-123',
});

// Multiple flags
const results = await client.evaluateMany(['flag-a', 'flag-b'], {
  userId: 'user-123',
});
// Returns: { 'flag-a': true, 'flag-b': false }

// All flags for the environment
const results = await client.evaluateAll({
  userId: 'user-123',
});
```

Context fields (`userId`, `attributes`) are always optional.

---

## Error Handling

- `FlagForgeError` thrown on: network error, non-2xx HTTP response, invalid JSON response
- `isEnabledSafe()` catches all errors and returns `false`
- `evaluateMany()` and `evaluateAll()` always throw on error — callers handle errors explicitly

---

## package.json

```json
{
  "name": "flagforge-node",
  "version": "0.1.0",
  "description": "Node.js client for FlagForge feature flagging",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "engines": { "node": ">=18" },
  "devDependencies": {
    "typescript": "^5",
    "vitest": "^1"
  }
}
```

---

## Testing

- Vitest
- `fetch` mocked globally via `vi.stubGlobal`
- Test cases: successful evaluation, network error, HTTP 4xx/5xx, invalid JSON, `isEnabledSafe` fallback, timeout

---

## Out of Scope

- Flag management (create/update/delete)
- Built-in caching
- Express / Fastify middleware integrations
- Node < 18 support
