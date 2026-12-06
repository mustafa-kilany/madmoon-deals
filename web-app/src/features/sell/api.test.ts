// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { codeFor } from './api';

describe('an upload answer without a code', () => {
  it('gets the code client.ts would give it', () => {
    expect([401, 403, 404, 400, 413, 422, 429, 500].map(codeFor)).toEqual([
      'UNAUTHORIZED',
      'FORBIDDEN',
      'NOT_FOUND',
      'VALIDATION',
      'VALIDATION',
      'VALIDATION',
      'RATE_LIMITED',
      'UNKNOWN',
    ]);
  });
});
