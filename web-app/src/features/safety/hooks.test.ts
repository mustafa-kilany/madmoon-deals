import { describe, expect, it } from 'vitest';
import { reportTarget } from './hooks';

// PLAN.md W7.6: the address says what's reported.
describe('reportTarget', () => {
  const from = (query: string) => reportTarget(new URLSearchParams(query));

  it('reads a listing or a person', () => {
    expect(from('listing=mobiles-0')).toEqual({ type: 'listing', id: 'mobiles-0' });
    expect(from('user=u1')).toEqual({ type: 'user', id: 'u1' });
  });

  it('is nothing without one, or with both', () => {
    expect(from('')).toBeUndefined();
    expect(from('listing=')).toBeUndefined();
    expect(from('listing=a&user=b')).toBeUndefined();
  });
});
