// The frame decides from the address alone (lib/frame.ts, PLAN.md W3.1, the board's frame contract §4.3).
import { describe, expect, it } from 'vitest';
import { frameFor, langOfPath, otherLanguagePath, signInNext } from './frame';

describe('the bottom bar', () => {
  it('is on the four tabs: Home, Auctions, Chats and Account', () => {
    for (const path of ['/ar', '/en', '/ar/', '/ar/auctions', '/en/chats', '/ar/account', '/en/account/']) {
      expect(frameFor(path).bottomNav, path).toBe(true);
    }
  });

  it('is nowhere else: not a conversation, not the pages under Account, not a listing', () => {
    for (const path of [
      '/ar/chats/c-1',
      '/ar/account/sign-in',
      '/ar/account/id',
      '/ar/listing/mobiles-0',
      '/en/search',
      '/en/c/mobiles',
      '/ar/refurbished',
      '/ar/saved',
      '/ar/sell',
      '/garbage',
      '/',
    ]) {
      expect(frameFor(path).bottomNav, path).toBe(false);
    }
  });
});

describe('the footer', () => {
  it('is on every page but chats, checkout and the sell form', () => {
    for (const path of ['/ar', '/en/auctions', '/ar/listing/mobiles-0', '/ar/legal/terms', '/en/account', '/ar/orders/SA-1', '/garbage']) {
      expect(frameFor(path).footer, path).toBe(true);
    }
    for (const path of ['/ar/chats', '/en/chats/c-1', '/ar/checkout/mobiles-0', '/en/checkout/x?offer=o', '/ar/sell', '/en/sell/']) {
      expect(frameFor(path).footer, path).toBe(false);
    }
  });
});

describe("Home's header", () => {
  it('is on Home only', () => {
    expect(frameFor('/ar').homeHeader).toBe(true);
    expect(frameFor('/en/').homeHeader).toBe(true);
    for (const path of ['/ar/auctions', '/en/search', '/ar/account', '/garbage']) expect(frameFor(path).homeHeader, path).toBe(false);
  });
});

describe("room for a listing's buy bar", () => {
  it('is left on a listing only, not on its offer or edit pages', () => {
    expect(frameFor('/ar/listing/mobiles-0').buyBarRoom).toBe(true);
    expect(frameFor('/en/listing/a%2Fb').buyBarRoom).toBe(true);
    for (const path of ['/ar/listing/mobiles-0/offer', '/ar/listing/mobiles-0/edit', '/ar', '/ar/c/mobiles']) {
      expect(frameFor(path).buyBarRoom, path).toBe(false);
    }
  });
});

describe('the language of an address', () => {
  it('is its first part, when that is ar or en', () => {
    expect(langOfPath('/ar')).toBe('ar');
    expect(langOfPath('/en/c/mobiles')).toBe('en');
    expect(langOfPath('/fr/x')).toBeUndefined();
    expect(langOfPath('/english')).toBeUndefined();
    expect(langOfPath('/')).toBeUndefined();
  });
});

describe('the same page in the other language', () => {
  it('keeps the page and its choices', () => {
    expect(otherLanguagePath('ar', '/ar/c/mobiles', '?sort=price_asc')).toBe('/en/c/mobiles?sort=price_asc');
    expect(otherLanguagePath('en', '/en/c/mobiles', '?sort=price_asc&brands=Apple')).toBe('/ar/c/mobiles?sort=price_asc&brands=Apple');
    expect(otherLanguagePath('ar', '/ar', '')).toBe('/en');
    expect(otherLanguagePath('en', '/en/', '')).toBe('/ar/');
    expect(otherLanguagePath('ar', '/ar/search', '?q=%D8%A2%D9%8A%D9%81%D9%88%D9%86')).toBe('/en/search?q=%D8%A2%D9%8A%D9%81%D9%88%D9%86');
  });

  it('puts an address without a language under the other one', () => {
    expect(otherLanguagePath('ar', '/garbage', '')).toBe('/en/garbage');
    expect(otherLanguagePath('ar', '/fr/x', '?a=1')).toBe('/en/fr/x?a=1');
  });
});

describe('where sign-in comes back to', () => {
  it('is the page the person was on', () => {
    expect(signInNext('/ar/listing/mobiles-0', '')).toBe('/ar/listing/mobiles-0');
    expect(signInNext('/en/c/mobiles', '?sort=price_asc')).toBe('/en/c/mobiles?sort=price_asc');
  });

  it('is nowhere in particular from the sign-in pages themselves', () => {
    expect(signInNext('/ar/account/sign-in', '?next=%2Far')).toBeUndefined();
    expect(signInNext('/en/account/email', '?mode=login')).toBeUndefined();
    expect(signInNext('/ar/account/reset-password', '')).toBeUndefined();
  });
});
