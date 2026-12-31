// @vitest-environment jsdom
// The listing page's states (PLAN.md W3.4, DESIGN.md §6.6): on sale, reserved, sold, your own; where a
// guest's buying goes; the thumbnails with the arrow keys; what Google may list; similar items' queries.
// (The buy buttons are drawn twice, the phone's fixed bar and the computer's column, one hidden by CSS,
// which jsdom doesn't apply: hence the getAll….)
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, User } from '@app/lib/types';
import { useSessionStore } from '~/stores/session';
import { renderIn, wordsIn } from '~/test/render';
import { ListingDetail } from './ListingPage';
import { similarPriceRange, similarQueries } from './similar';

const en = wordsIn('en');
const ar = wordsIn('ar');

const item: Item = {
  id: 'vehicles-3',
  category: 'vehicles',
  title: { ar: 'كيا سيراتو 2019', en: 'Kia Cerato 2019' },
  priceFils: 9_500_000,
  imageUrl: 'https://example.com/a_400.jpg',
  imageUrls: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg'],
  condition: 'loved',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'user-sami',
  description: 'A clean car with full service history, one owner, never in an accident, new tyres.',
  status: 'active',
  brand: 'Kia',
  model: 'Cerato',
  type: 'car',
  verified: true,
  location: { id: 'zarqa', name: { ar: 'الزرقاء', en: 'Zarqa' }, governorate: { ar: 'الزرقاء', en: 'Zarqa' } },
  saleType: 'fixed',
};

const user = (id: string) => ({ id, name: 'Someone', email: 'x@example.com' }) as User;
const guest = () => useSessionStore.setState({ status: 'guest', user: null, hint: null });
const signedInAs = (id: string) => useSessionStore.setState({ status: 'signedIn', user: user(id), hint: null });

const hrefsOf = (name: string) => screen.queryAllByRole('link', { name }).map(link => link.getAttribute('href'));

beforeEach(() => {
  // Similar items: an empty page from the API.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null, total: 0 }), { status: 200 })),
  );
  guest();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the listing page', () => {
  it('shows the listing: one h1, the price, condition, place, brand, seller and description', () => {
    renderIn('en', <ListingDetail item={item} />, { path: '/en/listing/vehicles-3' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Kia Cerato 2019' })).toBeTruthy();
    expect(screen.getByText('9500')).toBeTruthy();
    expect(screen.getByText(en('condition.loved'))).toBeTruthy();
    expect(screen.getByText('Zarqa')).toBeTruthy();
    expect(screen.getByText('Kia · Cerato')).toBeTruthy();
    expect(screen.getByText('Sami')).toBeTruthy();
    expect(screen.getByText(item.description)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Kia Cerato 2019' })).toBeTruthy();
  });

  it('the description stands out: dark words in a framed box', () => {
    renderIn('en', <ListingDetail item={item} />, { path: '/en/listing/vehicles-3' });
    const words = screen.getByText(item.description);
    expect(words.className).toContain('text-brand-espresso');
    expect(words.closest('section')!.className).toContain('border-brand-border');
    expect(words.closest('section')!.className).toContain('bg-brand-surface');
  });

  it('the seller has no made-up photo, and the brand guarantee’s icons can be seen on their dark box', () => {
    renderIn('en', <ListingDetail item={{ ...item, condition: 'refurbished_good', refurbished: { warrantyMonths: 12 } }} />, { path: '/en/listing/vehicles-3' });
    expect(screen.getByTestId('seller-picture').querySelector('img')).toBeNull();
    expect(screen.getByTestId('seller-picture').querySelector('svg')).toBeTruthy();
    const point = screen.getByText(en('refurbished.fullyTested')).closest('li')!;
    expect(point.querySelector('svg')!.getAttribute('class')).toContain('text-brand-on-primary');
  });

  it("a guest's Make an offer, Pay now and Chat go to sign-in and come back to this listing", () => {
    renderIn('en', <ListingDetail item={item} />, { path: '/en/listing/vehicles-3' });
    const signIn = '/en/account/sign-in?next=%2Fen%2Flisting%2Fvehicles-3';
    expect(hrefsOf(en('product.payNow'))).toEqual([signIn, signIn]);
    expect(hrefsOf(en('product.makeOffer'))).toEqual([signIn, signIn]);
    expect(hrefsOf(en('product.chat'))).toEqual([signIn]);
  });

  it('signed in, Pay now goes to checkout and Make an offer to the offer page', () => {
    signedInAs('user-ahmad');
    renderIn('ar', <ListingDetail item={item} />, { path: '/ar/listing/vehicles-3' });
    expect(hrefsOf(ar('product.payNow'))).toEqual(['/ar/checkout/vehicles-3', '/ar/checkout/vehicles-3']);
    expect(hrefsOf(ar('product.makeOffer'))).toEqual(['/ar/listing/vehicles-3/offer', '/ar/listing/vehicles-3/offer']);
    expect(hrefsOf(ar('listing.report'))).toContain('/ar/report?listing=vehicles-3');
  });

  it('reserved: the badge and "not available", no buy buttons, no Chat', () => {
    renderIn('en', <ListingDetail item={{ ...item, status: 'reserved' }} />, { path: '/en/listing/vehicles-3' });
    expect(screen.getByText(en('listing.reserved'))).toBeTruthy();
    expect(screen.getAllByText(en('listing.unavailable')).length).toBeGreaterThan(0);
    expect(hrefsOf(en('product.payNow'))).toEqual([]);
    expect(hrefsOf(en('product.makeOffer'))).toEqual([]);
    expect(hrefsOf(en('product.chat'))).toEqual([]);
  });

  it('sold: the badge and "not available", no buy buttons', () => {
    renderIn('ar', <ListingDetail item={{ ...item, status: 'sold' }} />, { path: '/ar/listing/vehicles-3' });
    expect(screen.getByText(ar('listing.sold'))).toBeTruthy();
    expect(screen.getAllByText(ar('listing.unavailable')).length).toBeGreaterThan(0);
    expect(hrefsOf(ar('product.payNow'))).toEqual([]);
  });

  it('your own listing on sale: Edit instead of buying, and no Report', () => {
    signedInAs('user-sami');
    renderIn('en', <ListingDetail item={item} />, { path: '/en/listing/vehicles-3' });
    expect(hrefsOf(en('editListing.open'))).toEqual(['/en/listing/vehicles-3/edit', '/en/listing/vehicles-3/edit']);
    expect(hrefsOf(en('product.payNow'))).toEqual([]);
    expect(hrefsOf(en('listing.report'))).toEqual([]);
  });

  it('your own listing sold: My sales', () => {
    signedInAs('user-sami');
    renderIn('en', <ListingDetail item={{ ...item, status: 'sold' }} />, { path: '/en/listing/vehicles-3' });
    expect(hrefsOf(en('sales.open'))).toEqual(['/en/sales', '/en/sales']);
    expect(screen.queryAllByText(en('listing.unavailable'))).toEqual([]);
  });

  it('a thumbnail shows its photo; the arrow keys move along in the reading direction', async () => {
    renderIn('ar', <ListingDetail item={item} />, { path: '/ar/listing/vehicles-3' });
    const big = () => screen.getByRole('img', { name: item.title.ar }).getAttribute('src');
    const thumb = (n: number) => screen.getByRole('button', { name: ar('product.photo', { index: n }) });
    expect(big()).toBe('https://example.com/a.jpg');
    await userEvent.click(thumb(2));
    expect(big()).toBe('https://example.com/b.jpg');
    expect(thumb(2).getAttribute('aria-pressed')).toBe('true');
    // Arabic reads right to left: the left arrow goes to the next photo.
    await userEvent.keyboard('{ArrowLeft}');
    expect(big()).toBe('https://example.com/c.jpg');
    expect(document.activeElement).toBe(thumb(3));
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(big()).toBe('https://example.com/a.jpg');
  });

  it('the test report opens in a window', async () => {
    const certificate = { image: { uri: 'https://example.com/report.jpg' }, shopName: 'Smart Fix Mobile', testedAt: Date.UTC(2026, 9, 24), specs: ['256GB'] };
    renderIn('en', <ListingDetail item={{ ...item, testCertificate: certificate }} />, { path: '/en/listing/vehicles-3' });
    expect(screen.queryByRole('heading', { name: en('certificate.title') })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: new RegExp(en('certificate.view')) }));
    expect(screen.getByRole('heading', { name: en('certificate.title') })).toBeTruthy();
    expect(screen.getByRole('img', { name: en('certificate.testedBy', { shop: 'Smart Fix Mobile' }) })).toBeTruthy();
  });

  it('a settings screenshot shows what was checked, and that no shop tested it', () => {
    const deviceProof = { device: 'Apple iPhone 13', specs: ['128GB'], checkedAt: Date.UTC(2026, 11, 26) };
    renderIn('en', <ListingDetail item={{ ...item, deviceProof }} />, { path: '/en/listing/vehicles-3' });
    expect(screen.getByTestId('device-proof').textContent).toBe(
      `${en('certificate.detailsChecked')}Apple iPhone 13 · 128GB${en('certificate.detailsCheckedHint')}`,
    );
  });

  it("a certified refurbished listing shows the brand's guarantee", () => {
    renderIn('en', <ListingDetail item={{ ...item, refurbished: { warrantyMonths: 12 } }} />, { path: '/en/listing/vehicles-3' });
    expect(screen.getByRole('heading', { name: en('refurbished.certifiedBy', { brand: 'Kia' }) })).toBeTruthy();
    expect(screen.getByText(en('refurbished.warranty', { months: 12 }))).toBeTruthy();
  });
});

describe('similar items (the app’s useSimilarItems)', () => {
  it('reaches 30% either side of the price, in whole dinars', () => {
    expect(similarPriceRange(10_000_000)).toEqual({ min: 7000, max: 13000 });
    expect(similarPriceRange(9_500)).toEqual({ min: 6, max: 13 });
  });

  it('asks for the same type at a similar price, then the same category', () => {
    const { matching, sameCategory } = similarQueries(item, 'price');
    expect(matching).toMatchObject({ category: 'vehicles', sort: 'recommended', filters: { types: ['car'], min: '6650', max: '12350' } });
    expect(sameCategory.filters.types).toEqual([]);
    expect(similarQueries(item, 'views').matching).toMatchObject({ sort: 'most_viewed', filters: { min: '', max: '' } });
  });
});
