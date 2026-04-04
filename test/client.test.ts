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
