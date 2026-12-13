import { describe, expect, it } from 'vitest';
import { orderFromQuery } from './hooks';

// PLAN.md W7.2: the order number from ?order= goes with the first message, as the server takes it.
describe('orderFromQuery', () => {
  it('takes an order number, in upper case', () => {
    expect(orderFromQuery('SA-123456')).toBe('SA-123456');
    expect(orderFromQuery(' sa-123456 ')).toBe('SA-123456');
  });

  it('ignores nothing, too long or anything else', () => {
    expect(orderFromQuery(null)).toBeUndefined();
    expect(orderFromQuery('')).toBeUndefined();
    expect(orderFromQuery('SA-1234567890123456789')).toBeUndefined();
    expect(orderFromQuery('<script>')).toBeUndefined();
  });
});
