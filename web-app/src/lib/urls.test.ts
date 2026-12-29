// The backend sends people back to two website pages itself, after Sanad and after the bank's card
// check (backend/src/lib/webReturn.ts, W1.5). This reads the backend's code and checks it builds the
// same addresses as lib/urls.ts, so a change on one side can't break the way back.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { urls } from './urls';

const backend = (file: string) => readFileSync(resolve(__dirname, '../../../backend/src', file), 'utf8');

/** The `path` the backend passes to websitePage(lang, path), from its code. */
function backendPaths(file: string): string[] {
  const code = backend(file);
  return [...code.matchAll(/websitePage\(lang, ([^)]+)\)/g)].map(([, argument]) => argument!.trim());
}

describe('the addresses the backend builds', () => {
  it('after Sanad: the ID verification page', () => {
    expect(backendPaths('modules/identity/routes.ts')).toEqual(["'/account/id'"]);
    expect(urls.idVerification('ar')).toBe('/ar' + '/account/id');
    expect(urls.idVerification('en')).toBe('/en/account/id');
  });

  it('after the bank: the order’s page, or the orders when the payment is unknown', () => {
    const code = backend('modules/payments/routes.ts');
    expect(backendPaths('modules/payments/routes.ts')).toEqual(['page']);
    const order = code.match(/payment \? `\/orders\/\$\{encodeURIComponent\(payment\.orderId\)\}` : '\/orders'/);
    expect(order, 'payments/routes.ts builds /orders/<id> or /orders').not.toBeNull();
    expect(urls.order('ar', 'SA-1')).toBe('/ar' + `/orders/${encodeURIComponent('SA-1')}`);
    expect(urls.orders('en')).toBe('/en' + '/orders');
  });

  it('after Sanad for Business (W10): the verify page, or the RFP’s contract after signing', () => {
    const code = backend('modules/business/routes.ts');
    expect(backendPaths('modules/business/routes.ts')).toEqual(['page']);
    expect(code).toContain("`/business/rfps/${encodeURIComponent(rfpId)}/contract` : '/business/verify'");
    expect(urls.businessVerify('ar')).toBe('/ar' + '/business/verify');
    expect(urls.businessContract('en', 'r/1')).toBe('/en' + `/business/rfps/${encodeURIComponent('r/1')}/contract`);
  });

  it('agrees with webReturn.ts on how the language starts the address', () => {
    expect(backend('lib/webReturn.ts')).toContain('`${env.WEB_ORIGIN}/${lang}${path}`');
  });
});

describe('urls', () => {
  it('keeps ids inside their part of the address', () => {
    expect(urls.listing('ar', 'a/b?c')).toBe('/ar/listing/a%2Fb%3Fc');
    expect(urls.order('en', 'SA-123456')).toBe('/en/orders/SA-123456');
  });

  it('adds only the search parameters that are set', () => {
    expect(urls.signIn('ar')).toBe('/ar/account/sign-in');
    expect(urls.signIn('ar', '/ar/orders')).toBe('/ar/account/sign-in?next=%2Far%2Forders');
    expect(urls.checkout('en', 'mobiles-0')).toBe('/en/checkout/mobiles-0');
    expect(urls.checkout('en', 'mobiles-0', 'o1')).toBe('/en/checkout/mobiles-0?offer=o1');
    expect(urls.report('ar', { user: 'u1' })).toBe('/ar/report?user=u1');
    expect(urls.category('ar', 'mobiles', 'sort=price_asc')).toBe('/ar/c/mobiles?sort=price_asc');
    expect(urls.category('ar', 'mobiles', '?sort=price_asc')).toBe('/ar/c/mobiles?sort=price_asc');
  });

  it('has an address for every page in routes.ts', () => {
    const routes = readFileSync(resolve(__dirname, '../routes.ts'), 'utf8');
    const paths = [...routes.matchAll(/soon\('([^']+)'/g)].map(([, path]) => path!);
    const built = Object.values(urls).map(build => (build as (...a: unknown[]) => string)('ar', 'x', 'y'));
    const pattern = (path: string) => new RegExp(`^/ar/${path.replace(/:[A-Za-z]+/g, '[^/?]+')}(\\?|$)`);
    expect(paths.filter(path => !built.some(address => pattern(path).test(address)))).toEqual([]);
  });
});
