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

  it('throws FlagForgeError on network failure', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Connection refused'));

    const error = await client.evaluateAll().catch(e => e);
    expect(error).toBeInstanceOf(FlagForgeError);
    expect(error.message).toBe('Connection refused');
  });

  it('throws FlagForgeError on HTTP 4xx', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 401, statusText: 'Unauthorized', json: async () => ({}) });

    const error = await client.evaluateAll().catch(e => e);
    expect(error).toBeInstanceOf(FlagForgeError);
    expect(error.message).toBe('HTTP 401: Unauthorized');
  });

  it('throws FlagForgeError on HTTP 5xx', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503, statusText: 'Service Unavailable', json: async () => ({}) });

    await expect(client.evaluateAll()).rejects.toThrow('HTTP 503: Service Unavailable');
  });

  it('throws FlagForgeError on invalid JSON', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => { throw new SyntaxError('Unexpected token'); },
    });

    const error = await client.evaluateAll().catch(e => e);
    expect(error).toBeInstanceOf(FlagForgeError);
    expect(error.message).toBe('Invalid JSON response');
  });

  it('throws FlagForgeError when response is not an object', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ['not', 'an', 'object'],
    });

    await expect(client.evaluateAll()).rejects.toThrow('Invalid JSON response');
  });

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
});
