// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { City, Order } from '@app/lib/types';
import { orderActions, stepsDone } from '~/features/orders/OrderCard';
import { PRIVATE_KEYS } from '~/stores/session';
import { addressAt, loadDelivery, saveDelivery } from './delivery';

// PLAN.md W5.4, W5.5: the address from a position, the details kept for next time, and the order's rules.
const city = (id: string, lat: number, lng: number) =>
  ({ id, name: { ar: id, en: id }, governorate: { ar: 'g', en: 'g' }, lat, lng }) as unknown as City;
const cities = [city('amman', 31.95, 35.93), city('salt', 32.04, 35.73)];

describe('addressAt', () => {
  it('the nearest area, and the street when the fix is close enough', async () => {
    const street = vi.fn(async () => 'Main St');
    expect(await addressAt({ lat: 32.03, lng: 35.72, accuracy: 20 }, cities, street)).toEqual({
      cityId: 'salt',
      address: 'Main St',
      spot: { lat: 32.03, lng: 35.72 },
    });
    expect(await addressAt({ lat: 32.03, lng: 35.72, accuracy: 2000 }, cities, street)).toEqual({ cityId: 'salt', address: '' });
    expect(street).toHaveBeenCalledTimes(1); // a rough fix asks no maps service
  });

  it('nothing outside Jordan, and the area alone when the street lookup fails', async () => {
    expect(await addressAt({ lat: 48.85, lng: 2.35, accuracy: 10 }, cities, async () => 'x')).toEqual({ address: '' });
    expect(await addressAt({ lat: 31.95, lng: 35.93, accuracy: 10 }, cities, () => Promise.reject(new Error('down')))).toEqual({
      cityId: 'amman',
      address: '',
      spot: { lat: 31.95, lng: 35.93 },
    });
  });
});

describe('the delivery details from last time', () => {
  it('kept per person, under a key that sign-out forgets, and only the known fields', () => {
    saveDelivery('u1', { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St 2' });
    expect(localStorage.getItem(`${PRIVATE_KEYS.lastDelivery}u1`)).toContain('Main St 2');
    expect(loadDelivery('u1')).toEqual({ name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St 2' });
    expect(loadDelivery('u2')).toEqual({});
    saveDelivery('u5', { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St 2', spot: { lat: 32.03, lng: 35.72 } });
    expect(loadDelivery('u5').spot).toEqual({ lat: 32.03, lng: 35.72 });
    localStorage.setItem(`${PRIVATE_KEYS.lastDelivery}u6`, '{"name":"Ok","spot":{"lat":"32","lng":2}}');
    expect(loadDelivery('u6')).toEqual({ name: 'Ok' });
    localStorage.setItem(`${PRIVATE_KEYS.lastDelivery}u3`, '{"address":5,"evil":"x","name":"Ok"}');
    expect(loadDelivery('u3')).toEqual({ name: 'Ok' });
    localStorage.setItem(`${PRIVATE_KEYS.lastDelivery}u4`, 'not json');
    expect(loadDelivery('u4')).toEqual({});
  });
});

describe('an order’s steps and what the buyer can do', () => {
  const order = (change: Partial<Order>) => ({ status: 'escrow_held', ...change }) as Order;

  it('steps: paid, on the way, delivered', () => {
    expect(stepsDone(order({ status: 'awaiting_payment' }))).toBe(0);
    expect(stepsDone(order({}))).toBe(1);
    expect(stepsDone(order({ courierStatus: 'picked_up' }))).toBe(2);
    expect(stepsDone(order({ status: 'completed' }))).toBe(3);
  });

  it('cancel until the pickup; a problem only at the door, once', () => {
    expect(orderActions(order({})).canCancel).toBe(true);
    expect(orderActions(order({ courierStatus: 'to_pickup' })).canCancel).toBe(true);
    expect(orderActions(order({ courierStatus: 'picked_up' }))).toMatchObject({ canCancel: false, canReport: true });
    expect(orderActions(order({ courierStatus: 'picked_up', itemIssue: { reason: 'defect', at: 1 } as Order['itemIssue'] })).canReport).toBe(false);
    expect(orderActions(order({ status: 'completed' }))).toMatchObject({ canCancel: false, canReport: false });
  });
});
