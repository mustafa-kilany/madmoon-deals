import { describe, expect, it } from 'vitest';
import { isJordanIban, normalizeIban } from '@app/lib/iban';
import type { Order } from '@app/lib/types';
import { ibanGroups } from './hooks';
import { saleState } from './SalesPage';

// PLAN.md W6.3: where a sale stands from the seller's side, and the IBAN as it's typed.
describe('saleState', () => {
  const order = (change: Partial<Order>) => ({ status: 'escrow_held', ...change }) as Order;

  it('follows the delivery: get it ready, with the driver, delivered, paid out', () => {
    expect(saleState(order({}))).toMatchObject({ key: 'getReady', step: 1 });
    expect(saleState(order({ courierStatus: 'to_pickup' }))).toMatchObject({ key: 'getReady', step: 1 });
    expect(saleState(order({ courierStatus: 'picked_up' }))).toMatchObject({ key: 'withDriver', step: 2 });
    expect(saleState(order({ status: 'completed' }))).toMatchObject({ key: 'delivered', step: 3 });
    expect(saleState(order({ status: 'completed', payout: { status: 'paid', amountFils: 1 } }))).toMatchObject({ key: 'paidOut', step: 3 });
  });

  it('says when it went wrong, without steps', () => {
    expect(saleState(order({ courierStatus: 'failed' }))).toMatchObject({ key: 'problem', step: 0 });
    expect(saleState(order({ status: 'cancelled' }))).toMatchObject({ key: 'cancelled', step: 0 });
    expect(saleState(order({ status: 'refunded' }))).toMatchObject({ key: 'refunded', step: 0 });
  });
});

describe('ibanGroups', () => {
  it('groups in fours, in capitals, with Arabic digits as Latin', () => {
    expect(ibanGroups('jo94cbjo0010000000000131000302')).toBe('JO94 CBJO 0010 0000 0000 0131 0003 02');
    expect(ibanGroups('JO94 CB')).toBe('JO94 CB');
    expect(ibanGroups('JO٩٤')).toBe('JO94');
  });

  it('stops at 30 characters, and what it shows still checks out', () => {
    const shown = ibanGroups('JO94CBJO0010000000000131000302999');
    expect(shown).toBe('JO94 CBJO 0010 0000 0000 0131 0003 02');
    expect(isJordanIban(normalizeIban(shown))).toBe(true);
  });
});
