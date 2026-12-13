import { describe, expect, it } from 'vitest';
import { amountFils } from './amount';

describe('amountFils', () => {
  it('reads whole and decimal dinars as fils', () => {
    expect(amountFils('450')).toBe(450_000);
    expect(amountFils(' 450.5 ')).toBe(450_500);
    expect(amountFils('450,25')).toBe(450_250);
    expect(amountFils('0.001')).toBe(1);
  });

  it('refuses anything that is not a positive amount', () => {
    for (const text of ['', '   ', 'abc', '0', '-3', '12abc', 'Infinity']) expect(amountFils(text)).toBeUndefined();
  });
});
