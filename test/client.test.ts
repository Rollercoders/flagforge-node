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
});
