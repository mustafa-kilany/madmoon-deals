import { describe, expect, it } from 'vitest';
import { isSafeNext, safeNext } from './safeNext';

describe('isSafeNext: only our own pages after signing in', () => {
  it.each([
    '/ar/orders/SA-123456',
    '/ar',
    '/en',
    '/en/listing/mobiles-0',
    '/ar/c/mobiles?sort=price_asc&brands=Apple',
    '/ar/search?q=%D8%A2%D9%8A%D9%81%D9%88%D9%86',
    '/ar/search?q=a%2Fb',
    '/en/checkout/mobiles-0?offer=o1',
  ])('lets %s through', next => {
    expect(isSafeNext(next)).toBe(true);
  });

  it.each([
    '//evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    'https://evil.com',
    'http://localhost:5175/ar',
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,hi',
    '/fr/x',
    '/arx',
    '/ar//evil.com',
    '/ar/\\evil.com',
    '%2F%2Fevil.com',
    '/ar/%2F%2Fevil.com',
    '/ar/%5Cevil.com',
    '/ar/%252F%252Fevil.com',
    '/ar/../../evil',
    '/ar/%2e%2e/%2e%2e/x',
    '/ar/\tx',
    '/ar/\nx',
    '/ar/%0d%0aSet-Cookie:x',
    ' /ar',
    '',
    'ar/orders',
    undefined,
    null,
    42,
    ['/ar'],
  ])('refuses %j', next => {
    expect(isSafeNext(next)).toBe(false);
  });

  it('sends anything else home, in the page’s language', () => {
    expect(safeNext('//evil.com', 'en')).toBe('/en');
    expect(safeNext('/ar/orders', 'en')).toBe('/ar/orders');
  });
});
