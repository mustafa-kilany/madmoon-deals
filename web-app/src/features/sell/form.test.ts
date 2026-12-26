// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as listingRules from '@app/lib/listing';
import {
  auctionEnd,
  fieldProblems,
  findProblems,
  firstProblem,
  loadPickup,
  moveItem,
  parseJodToFils,
  photoFileProblem,
  savePickup,
  sellSchema,
  serverProblems,
  type SellFields,
} from './form';

// The title's rule is the app's own (@app/lib/listing titleValid), watched so a test can tell it's used.
vi.mock('@app/lib/listing', async original => {
  const rules = await original<typeof listingRules>();
  return { ...rules, titleValid: vi.fn(rules.titleValid) };
});
import { useSessionStore } from '~/stores/session';

const TEN_WORDS = 'one two three four five six seven eight nine ten';

const ready: SellFields = {
  title: 'Wooden toy train',
  description: TEN_WORDS,
  category: 'kids',
  type: 'toys',
  condition: 'excellent',
  brand: '',
  model: '',
  cityId: 'amman',
  saleType: 'fixed',
  price: '25',
  startingBid: '',
  increment: '1',
  duration: '3',
  pickupAddress: 'Wasfi Al-Tal St, building 40',
  pickupPhone: '0791234567',
  pickupNotes: '',
};

describe('the sell form', () => {
  it('is ready with a photo uploaded and every part filled in', () => {
    expect(findProblems(ready, ['done'], false)).toEqual({});
  });

  it('refuses a 9-word description, as the app (lib/listing.ts)', () => {
    const nine = 'one two three four five six seven eight nine';
    expect(findProblems({ ...ready, description: nine }, ['done'], false)).toEqual({ description: 'descriptionTooShort' });
  });

  it('the title follows the app’s rule (2 to 100 characters), through its own titleValid', () => {
    expect(findProblems({ ...ready, title: 'a' }, ['done'], false)).toEqual({ title: 'titleRequired' });
    expect(findProblems({ ...ready, title: 'ab' }, ['done'], false)).toEqual({});
    expect(findProblems({ ...ready, title: 'x'.repeat(101) }, ['done'], false)).toEqual({ title: 'titleRequired' });
    vi.mocked(listingRules.titleValid).mockReturnValueOnce(false);
    expect(findProblems(ready, ['done'], false)).toEqual({ title: 'titleRequired' });
  });

  it('names every missing part, the first on the page first', () => {
    const empty = { ...ready, title: ' ', description: '', pickupAddress: '', pickupPhone: '', price: '' };
    const problems = findProblems(empty, [], false);
    expect(problems).toEqual({
      photos: 'photoRequired',
      title: 'titleRequired',
      description: 'descriptionTooShort',
      pickupAddress: 'pickupAddress',
      pickupPhone: 'pickupPhone',
      price: 'priceRequired',
    });
    expect(firstProblem(problems)).toBe('photos');
    expect(firstProblem({ pickupPhone: 'pickupPhone', description: 'descriptionTooShort' })).toBe('description');
  });

  it('waits for photos still uploading or failed', () => {
    expect(findProblems(ready, ['done', 'uploading'], false)).toEqual({ photos: 'photosPending' });
    expect(findProblems(ready, ['failed'], false)).toEqual({ photos: 'photosPending' });
  });

  it('waits for the shop’s test report on types that need one (W6.2)', () => {
    // The report is checked against the brand, so the brand comes first (the app's needs).
    expect(findProblems(ready, ['done'], true)).toEqual({ brand: 'brandRequired', certificate: 'certificateMissing' });
    const phone = { ...ready, category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 15' };
    expect(findProblems(phone, ['done'], true)).toEqual({ certificate: 'certificateMissing' });
    // A pass for the device chosen now is what unlocks it.
    expect(findProblems(phone, ['done'], true, true)).toEqual({});
    // A type that doesn't need one ignores it.
    expect(findProblems(ready, ['done'], false, false)).toEqual({});
  });

  it('takes a settings screenshot only for a fixed price under 300 JOD', () => {
    const phone = { ...ready, category: 'mobiles', type: 'phones', brand: 'Apple', model: 'iPhone 15' };
    const withScreenshot = (fields: object) => findProblems({ ...phone, ...fields }, ['done'], true, true, 'device_screenshot');
    expect(withScreenshot({ price: '299.999' })).toEqual({});
    expect(withScreenshot({ price: '300' })).toEqual({ certificate: 'certificateNeedsShop' });
    expect(withScreenshot({ saleType: 'auction', startingBid: '10' })).toEqual({ certificate: 'certificateNeedsShop' });
    // No price yet: only the price is missing.
    expect(withScreenshot({ price: '' })).toEqual({ price: 'priceRequired' });
  });

  it('checks the starting bid and the step of an auction instead of the price', () => {
    const auction = { ...ready, saleType: 'auction' as const, price: '' };
    expect(findProblems({ ...auction, startingBid: '10' }, ['done'], false)).toEqual({});
    expect(findProblems({ ...auction, startingBid: '0', increment: '0.05' }, ['done'], false)).toEqual({
      startingBid: 'priceRequired',
      increment: 'incrementTooLow',
    });
  });

  it('ends an auction 1, 3 or 7 days from now', () => {
    expect(auctionEnd('3', 1_000)).toBe(1_000 + 3 * 24 * 60 * 60 * 1000);
    expect(auctionEnd('7', 0)).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('reads prices in JOD as fils, Arabic digits too', () => {
    expect(parseJodToFils('12.5')).toBe(12_500);
    expect(parseJodToFils('١٢٫٥')).toBe(12_500);
    expect(parseJodToFils('12,5')).toBe(12_500);
    expect(parseJodToFils('0')).toBeUndefined();
    expect(parseJodToFils('-3')).toBeUndefined();
    expect(parseJodToFils('abc')).toBeUndefined();
  });
});

describe('the typed fields’ Zod schema', () => {
  it('passes a filled-in fixed-price listing and an auction', () => {
    expect(sellSchema(false).safeParse(ready).success).toBe(true);
    expect(sellSchema(false).safeParse({ ...ready, saleType: 'auction', price: '', startingBid: '10', increment: '0.5' }).success).toBe(true);
  });

  it('refuses each part with its own message', () => {
    expect(
      fieldProblems({ ...ready, title: 'x', description: 'too short', pickupAddress: 'abc', pickupPhone: '123', price: '0' }, false),
    ).toEqual({
      title: 'titleRequired',
      description: 'descriptionTooShort',
      pickupAddress: 'pickupAddress',
      pickupPhone: 'pickupPhone',
      price: 'priceRequired',
    });
  });

  it('wants the brand only for a type that needs the shop’s test report', () => {
    expect(fieldProblems(ready, false)).toEqual({});
    expect(fieldProblems(ready, true)).toEqual({ brand: 'brandRequired' });
    expect(fieldProblems({ ...ready, brand: 'Apple' }, true)).toEqual({});
  });

  it('checks only the prices of the chosen way of selling', () => {
    // An auction ignores the fixed price; a fixed price ignores the auction's.
    expect(fieldProblems({ ...ready, saleType: 'auction', price: '', startingBid: '', increment: '0.05' }, false)).toEqual({
      startingBid: 'priceRequired',
      increment: 'incrementTooLow',
    });
    expect(fieldProblems({ ...ready, startingBid: 'x', increment: '0' }, false)).toEqual({});
  });

  it('refuses a condition or a duration that isn’t one of the app’s', () => {
    expect(sellSchema(false).safeParse({ ...ready, condition: 'broken' }).success).toBe(false);
    expect(sellSchema(false).safeParse({ ...ready, duration: '5' }).success).toBe(false);
  });
});

describe("the server's VALIDATION answer", () => {
  it('lands on the fields it names', () => {
    const message = 'description: description: at least 10 words, at most 2000 characters; pickup.phone: Invalid';
    expect(serverProblems(message, 'fixed')).toEqual({ description: 'descriptionTooShort', pickupPhone: 'pickupPhone' });
  });

  it('puts the price on the starting bid for an auction, and unknown parts nowhere', () => {
    expect(serverProblems('priceFils: Too big', 'auction')).toEqual({ startingBid: 'priceRequired' });
    expect(serverProblems('imageUrls: a photo is already on another listing', 'fixed')).toEqual({ photos: 'invalid' });
    expect(serverProblems('Body is too large', 'fixed')).toEqual({});
  });
});

describe('photos', () => {
  it('takes JPEG, PNG and WebP up to 10 MB', () => {
    expect(photoFileProblem({ type: 'image/png', size: 1000 })).toBeUndefined();
    expect(photoFileProblem({ type: 'image/gif', size: 1000 })).toBe('photoType');
    expect(photoFileProblem({ type: 'image/jpeg', size: 11 * 1024 * 1024 })).toBe('photoTooBig');
  });

  it('moves one to another place', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});

describe('the remembered place and pickup', () => {
  beforeEach(() => localStorage.clear());

  it('is kept per person in this browser, and forgotten at every sign-out (stores/session.ts)', () => {
    savePickup('u1', { cityId: 'salt', address: 'Main St 2', phone: '0791234567', notes: '' });
    expect(loadPickup('u1')).toEqual({ cityId: 'salt', address: 'Main St 2', phone: '0791234567', notes: '' });
    expect(loadPickup('u2')).toEqual({});
    localStorage.setItem('session', 'kept');
    useSessionStore.getState().signOut();
    expect(loadPickup('u1')).toEqual({});
    expect(localStorage.getItem('session')).not.toBeNull();
  });

  it('ignores anything broken', () => {
    localStorage.setItem('madmoon-sell-pickup:u1', '{not json');
    expect(loadPickup('u1')).toEqual({});
    localStorage.setItem('madmoon-sell-pickup:u1', JSON.stringify({ phone: 5 }));
    expect(loadPickup('u1').phone).toBeUndefined();
  });
});
