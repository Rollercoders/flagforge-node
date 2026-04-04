# flagforge-node Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementare `flagforge-node`, una libreria Node.js client read-only per consumare feature flag da FlagForge, zero dipendenze esterne, pubblicabile su npm.

**Architecture:** Un singolo `FlagForgeClient` che espone quattro metodi (`isEnabled`, `isEnabledSafe`, `evaluateMany`, `evaluateAll`). Tutti i metodi chiamano `POST /api/evaluate/all` sul server FlagForge usando `fetch` nativo. Gli errori sono incapsulati in `FlagForgeError`.

**Tech Stack:** TypeScript 5, Node.js 18+, Vitest 1, ESM modules.

---

## File Structure

| File | Responsabilità |
|------|---------------|
| `src/client.ts` | Classe `FlagForgeClient` + classe `FlagForgeError` |
| `src/index.ts` | Re-export pubblici |
| `test/client.test.ts` | Tutti i test con `fetch` mockato via `vi.stubGlobal` |
| `package.json` | Configurazione npm, scripts, devDependencies |
| `tsconfig.json` | Configurazione TypeScript ESM |

---

### Task 1: Scaffolding del progetto

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`

- [ ] **Step 1: Inizializza git e crea `package.json`**

```bash
cd ~/Projects/misc/flagforge-node
git init
```

Crea `package.json`:

```json
{
  "name": "flagforge-node",
  "version": "0.1.0",
  "description": "Node.js client for FlagForge feature flagging",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  },
  "engines": { "node": ">=18" },
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "^5",
    "vitest": "^1"
  }
}
```

- [ ] **Step 2: Crea `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "test"]
}
```

- [ ] **Step 3: Installa le dipendenze**

```bash
npm install
```

Output atteso: cartella `node_modules/` creata, nessun errore.

- [ ] **Step 4: Commit**

```bash
git add package.json tsconfig.json package-lock.json
git commit -m "chore: project scaffold"
```

---

### Task 2: FlagForgeError e tipi

**Files:**
- Create: `src/client.ts` (solo `FlagForgeError` e i tipi)
- Create: `src/index.ts`
- Create: `test/client.test.ts` (test per FlagForgeError)

- [ ] **Step 1: Scrivi il test per `FlagForgeError`**

Crea `test/client.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FlagForgeClient, FlagForgeError } from '../src/index.js';

describe('FlagForgeError', () => {
  it('is an instance of Error', () => {
    const err = new FlagForgeError('something went wrong');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(FlagForgeError);
    expect(err.message).toBe('something went wrong');
    expect(err.name).toBe('FlagForgeError');
  });
});
```

- [ ] **Step 2: Esegui il test per verificare che fallisca**

```bash
npm test
```

Output atteso: FAIL con "Cannot find module '../src/index.js'"

- [ ] **Step 3: Crea `src/client.ts` con `FlagForgeError` e i tipi**

```typescript
export class FlagForgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FlagForgeError';
  }
}

export interface FlagForgeClientOptions {
  host: string;
  apiKey: string;
  timeout?: number;
}

export interface EvaluationContext {
  userId?: string;
  attributes?: Record<string, unknown>;
}

export type FlagResults = Record<string, boolean>;
```

- [ ] **Step 4: Crea `src/index.ts`**

```typescript
export { FlagForgeClient, FlagForgeError } from './client.js';
export type { FlagForgeClientOptions, EvaluationContext, FlagResults } from './client.js';
```

**Nota:** `FlagForgeClient` non esiste ancora — verrà aggiunta nei task successivi. Per ora, aggiungi un export placeholder alla fine di `src/client.ts`:

```typescript
// Placeholder — implementato nel Task 3
export class FlagForgeClient {
  constructor(_options: FlagForgeClientOptions) {}
}
```

- [ ] **Step 5: Esegui i test**

```bash
npm test
```

Output atteso: PASS per il test di `FlagForgeError`.

- [ ] **Step 6: Commit**

```bash
git add src/client.ts src/index.ts test/client.test.ts
git commit -m "feat: add FlagForgeError and type definitions"
```

---

### Task 3: Costruttore e chiamata HTTP base

**Files:**
- Modify: `src/client.ts` — implementa `FlagForgeClient` con il metodo interno `_evaluateAll`
- Modify: `test/client.test.ts` — aggiungi test per la chiamata HTTP

- [ ] **Step 1: Aggiungi test per la chiamata HTTP riuscita**

Aggiungi in fondo a `test/client.test.ts`, dentro un nuovo `describe`:

```typescript
describe('FlagForgeClient', () => {
  let client: FlagForgeClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
    client = new FlagForgeClient({
      host: 'https://flags.example.com',
      apiKey: 'ff_test',
    });
  });

  it('calls POST /api/evaluate/all with correct headers and body', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 'flag-a': true, 'flag-b': false }),
    });

    const result = await client.evaluateAll({ userId: 'user-1', attributes: { plan: 'pro' } });

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://flags.example.com/api/evaluate/all');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      userId: 'user-1',
      attributes: { plan: 'pro' },
    });
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['Authorization']).toBe('Bearer ff_test');
    expect(result).toEqual({ 'flag-a': true, 'flag-b': false });
  });
});
```

- [ ] **Step 2: Esegui per verificare che fallisca**

```bash
npm test
```

Output atteso: FAIL con "client.evaluateAll is not a function"

- [ ] **Step 3: Sostituisci il placeholder `FlagForgeClient` in `src/client.ts`**

Rimuovi la classe placeholder e aggiungi l'implementazione completa:

```typescript
export class FlagForgeClient {
  private readonly host: string;
  private readonly apiKey: string;
  private readonly timeout: number;

  constructor(options: FlagForgeClientOptions) {
    this.host = options.host.replace(/\/$/, '');
    this.apiKey = options.apiKey;
    this.timeout = options.timeout ?? 5000;
  }

  async evaluateAll(context: EvaluationContext = {}): Promise<FlagResults> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    let response: Response;
    try {
      response = await fetch(`${this.host}/api/evaluate/all`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(context),
        signal: controller.signal,
      });
    } catch (err) {
      throw new FlagForgeError(
        err instanceof Error ? err.message : 'Network error'
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new FlagForgeError(`HTTP ${response.status}: ${response.statusText}`);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new FlagForgeError('Invalid JSON response');
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      throw new FlagForgeError('Invalid JSON response');
    }

    return data as FlagResults;
  }

  async isEnabled(flagKey: string, context: EvaluationContext = {}): Promise<boolean> {
    const results = await this.evaluateAll(context);
    return results[flagKey] === true;
  }

  async isEnabledSafe(flagKey: string, context: EvaluationContext = {}): Promise<boolean> {
    try {
      return await this.isEnabled(flagKey, context);
    } catch {
      return false;
    }
  }

  async evaluateMany(flagKeys: string[], context: EvaluationContext = {}): Promise<FlagResults> {
    const all = await this.evaluateAll(context);
    return Object.fromEntries(flagKeys.map((k) => [k, all[k] === true]));
  }
}
```

- [ ] **Step 4: Esegui i test**

```bash
npm test
```

Output atteso: PASS per tutti i test fino ad ora.

- [ ] **Step 5: Commit**

```bash
git add src/client.ts test/client.test.ts
git commit -m "feat: implement FlagForgeClient with evaluateAll, isEnabled, isEnabledSafe, evaluateMany"
```

---

### Task 4: Test per gli errori

**Files:**
- Modify: `test/client.test.ts` — aggiungi test per ogni scenario di errore

- [ ] **Step 1: Aggiungi test per errore di rete**

Aggiungi dentro il `describe('FlagForgeClient')` esistente:

```typescript
  it('throws FlagForgeError on network failure', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Connection refused'));

    await expect(client.evaluateAll()).rejects.toThrow(FlagForgeError);
    await expect(client.evaluateAll()).rejects.toThrow('Connection refused');
  });
```

- [ ] **Step 2: Aggiungi test per HTTP 4xx/5xx**

```typescript
  it('throws FlagForgeError on HTTP 4xx', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 401, statusText: 'Unauthorized', json: async () => ({}) });

    await expect(client.evaluateAll()).rejects.toThrow(FlagForgeError);
    await expect(client.evaluateAll()).rejects.toThrow('HTTP 401: Unauthorized');
  });

  it('throws FlagForgeError on HTTP 5xx', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503, statusText: 'Service Unavailable', json: async () => ({}) });

    await expect(client.evaluateAll()).rejects.toThrow('HTTP 503: Service Unavailable');
  });
```

- [ ] **Step 3: Aggiungi test per JSON non valido**

```typescript
  it('throws FlagForgeError on invalid JSON', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => { throw new SyntaxError('Unexpected token'); },
    });

    await expect(client.evaluateAll()).rejects.toThrow(FlagForgeError);
    await expect(client.evaluateAll()).rejects.toThrow('Invalid JSON response');
  });

  it('throws FlagForgeError when response is not an object', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ['not', 'an', 'object'],
    });

    await expect(client.evaluateAll()).rejects.toThrow('Invalid JSON response');
  });
```

- [ ] **Step 4: Aggiungi test per `isEnabledSafe`**

```typescript
  it('isEnabledSafe returns false on network error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network down'));

    const result = await client.isEnabledSafe('my-flag');
    expect(result).toBe(false);
  });

  it('isEnabledSafe returns false when flag not present', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 'other-flag': true }),
    });

    const result = await client.isEnabledSafe('my-flag');
    expect(result).toBe(false);
  });

  it('isEnabledSafe returns true when flag is enabled', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 'my-flag': true }),
    });

    const result = await client.isEnabledSafe('my-flag');
    expect(result).toBe(true);
  });
```

- [ ] **Step 5: Aggiungi test per `evaluateMany`**

```typescript
  it('evaluateMany returns only requested flags', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 'flag-a': true, 'flag-b': false, 'flag-c': true }),
    });

    const result = await client.evaluateMany(['flag-a', 'flag-b']);
    expect(result).toEqual({ 'flag-a': true, 'flag-b': false });
    expect(result).not.toHaveProperty('flag-c');
  });

  it('evaluateMany returns false for flags not in response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 'flag-a': true }),
    });

    const result = await client.evaluateMany(['flag-a', 'flag-missing']);
    expect(result).toEqual({ 'flag-a': true, 'flag-missing': false });
  });
```

- [ ] **Step 6: Aggiungi test per timeout**

```typescript
  it('throws FlagForgeError on timeout', async () => {
    mockFetch.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          (init.signal as AbortSignal).addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          );
        })
    );

    const fastClient = new FlagForgeClient({
      host: 'https://flags.example.com',
      apiKey: 'ff_test',
      timeout: 1,
    });

    await expect(fastClient.evaluateAll()).rejects.toThrow(FlagForgeError);
  });
```

- [ ] **Step 7: Esegui tutti i test**

```bash
npm test
```

Output atteso: tutti i test PASS.

- [ ] **Step 8: Commit**

```bash
git add test/client.test.ts
git commit -m "test: add comprehensive error and edge case tests"
```

---

### Task 5: Build e verifica degli artefatti

**Files:**
- No new files — verifica che la build TypeScript produca artefatti corretti

- [ ] **Step 1: Esegui la build**

```bash
npm run build
```

Output atteso: cartella `dist/` creata con `index.js`, `index.d.ts`, `client.js`, `client.d.ts`.

- [ ] **Step 2: Verifica le esportazioni pubbliche**

```bash
node -e "
import('./dist/index.js').then(m => {
  console.log('exports:', Object.keys(m));
  const c = new m.FlagForgeClient({ host: 'http://localhost', apiKey: 'ff_test' });
  console.log('client methods:', ['isEnabled','isEnabledSafe','evaluateMany','evaluateAll'].map(k => k + ': ' + (typeof c[k])));
});
"
```

Output atteso:
```
exports: [ 'FlagForgeClient', 'FlagForgeError' ]
client methods: [
  'isEnabled: function',
  'isEnabledSafe: function',
  'evaluateMany: function',
  'evaluateAll: function'
]
```

- [ ] **Step 3: Aggiungi `dist/` a `.gitignore`**

Crea `.gitignore`:

```
node_modules/
dist/
```

- [ ] **Step 4: Commit**

```bash
git add .gitignore
git commit -m "chore: add .gitignore"
```

---

### Task 6: README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Crea `README.md`**

```markdown
# flagforge-node

Node.js client for [FlagForge](https://github.com/your-org/flagforge) feature flags. Read-only, zero dependencies, uses native `fetch` (Node 18+).

## Installation

```bash
npm install flagforge-node
```

## Usage

```typescript
import { FlagForgeClient } from 'flagforge-node';

const client = new FlagForgeClient({
  host:    'https://flagforge.myapp.com',
  apiKey:  'ff_xxxx',
  timeout: 5000, // ms, optional — default: 5000
});

// Single flag — throws FlagForgeError on error
const enabled = await client.isEnabled('new-dashboard', {
  userId:     'user-123',
  attributes: { plan: 'premium' },
});

// Single flag — returns false on error (no exception)
const safe = await client.isEnabledSafe('new-dashboard', { userId: 'user-123' });

// Subset of flags
const results = await client.evaluateMany(['flag-a', 'flag-b'], { userId: 'user-123' });
// { 'flag-a': true, 'flag-b': false }

// All flags for the environment
const all = await client.evaluateAll({ userId: 'user-123' });
```

## Error Handling

All methods except `isEnabledSafe` throw `FlagForgeError` on:
- Network errors
- Non-2xx HTTP responses
- Invalid JSON responses
- Timeout

```typescript
import { FlagForgeError } from 'flagforge-node';

try {
  const enabled = await client.isEnabled('my-flag');
} catch (err) {
  if (err instanceof FlagForgeError) {
    console.error('Flag evaluation failed:', err.message);
  }
}
```

## Requirements

- Node.js 18+
- FlagForge server with `POST /api/evaluate/all` endpoint
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with usage and error handling examples"
```

---

## Self-Review

**Spec coverage:**
- ✅ `FlagForgeClient` con costruttore (`host`, `apiKey`, `timeout`)
- ✅ `isEnabled(flagKey, context)` — throws `FlagForgeError` on error
- ✅ `isEnabledSafe(flagKey, context)` — returns `false` on error
- ✅ `evaluateMany(flagKeys, context)` — returns `Record<string, boolean>`
- ✅ `evaluateAll(context)` — returns tutti i flag
- ✅ Context fields (`userId`, `attributes`) opzionali
- ✅ `FlagForgeError` su: network error, non-2xx, JSON invalido
- ✅ `isEnabledSafe` cattura tutti gli errori
- ✅ Test: vitest, `vi.stubGlobal`, tutti i casi della spec
- ✅ Zero dipendenze esterne
- ✅ ESM, `"type": "module"`, `dist/` come output
- ✅ `.gitignore` per `node_modules/` e `dist/`

**Placeholder scan:** Nessun TBD, nessun TODO, nessun "add appropriate error handling" generico.

**Type consistency:** `FlagForgeError`, `FlagForgeClientOptions`, `EvaluationContext`, `FlagResults` usati coerentemente in tutti i task.
