import { describe, expect, it } from 'vitest';
// As text: its types lead to React Navigation, which the website's check doesn't install (ci.yml).
import appRoutes from '@app/services/push/routeForPush.ts?raw';
import { pageForNotification } from './pageFor';

// PLAN.md W7.1: every kind the server sends opens the page its push opens in the app.
describe('pageForNotification', () => {
  const open = (type: string, refId: string | null = 'x-1') => pageForNotification('en', { type, refId });

  it('opens the page of each kind', () => {
    expect(open('chat')).toBe('/en/chats/x-1');
    expect(open('offer')).toBe('/en/chats/x-1');
    expect(open('outbid')).toBe('/en/listing/x-1');
    expect(open('auction_won')).toBe('/en/listing/x-1');
    expect(open('listing')).toBe('/en/listing/x-1');
    expect(open('order')).toBe('/en/orders/x-1');
    expect(open('sale')).toBe('/en/sales');
    expect(open('support')).toBe('/en/support');
  });

  it('falls back to the list without an id, in the page language', () => {
    expect(pageForNotification('ar', { type: 'chat', refId: null })).toBe('/ar/chats');
    expect(pageForNotification('ar', { type: 'order', refId: null })).toBe('/ar/orders');
    expect(pageForNotification('ar', { type: 'outbid', refId: null })).toBeNull();
  });

  it("opens nothing for a courier's delivery or an unknown kind", () => {
    expect(open('delivery')).toBeNull();
    expect(open('something-new')).toBeNull();
  });

  it('knows every kind the app knows, except the courier one', () => {
    const kinds = [...appRoutes.matchAll(/case '(\w+)':/g)].map(match => match[1] ?? '');
    expect(kinds).toEqual(expect.arrayContaining(['chat', 'offer', 'outbid', 'auction_won', 'listing', 'order', 'delivery', 'support', 'sale']));
    for (const type of kinds) if (type !== 'delivery') expect(open(type), type).not.toBeNull();
  });
});
