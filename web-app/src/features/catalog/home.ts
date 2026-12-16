// Home's data: the categories, the Certified Refurbished store at a glance, the soonest-ending live
// auctions and, on the website only (the owner, 2026-12-16: a fuller Home), recommended listings, read on the website's server so the page arrives whole (Google,
// WhatsApp, JavaScript off) and seeds the browser's cache (PATTERNS.md §4.3). Recently viewed belongs
// to this browser, so the page asks for it once it has started.
import { emptyFilters } from '@app/lib/browsing';
import type { Category, ListingPage, ListingQuery } from '@app/lib/types';
import { getCategories, searchListings } from './api';

/** What useRefurbishedSummary() (hooks.ts, the app's) asks: cheapest first, so the first item is the "from" price. */
export const REFURBISHED_SUMMARY_QUERY: ListingQuery = { refurbished: true, format: 'all', sort: 'price_asc', filters: emptyFilters() };

/** The first page of live auctions, soonest ending first; Home shows the top one (the app's FEATURED_QUERY). */
export const LIVE_AUCTIONS_QUERY: ListingQuery = { format: 'auction', sort: 'ending_soon', filters: emptyFilters() };

/** The website's own "Recommended" grid: fixed-price listings in the browse pages' default order (verified sellers first, then newest); auctions have their own row. */
export const RECOMMENDED_QUERY: ListingQuery = { format: 'fixed', sort: 'recommended', filters: emptyFilters() };

export type HomeData = { categories: Category[]; refurbished: ListingPage; auctions: ListingPage; recommended: ListingPage };

/** On the website's server: the four reads at the same time. */
export async function loadHome(): Promise<HomeData> {
  const [categories, refurbished, auctions, recommended] = await Promise.all([
    getCategories(),
    searchListings(REFURBISHED_SUMMARY_QUERY),
    searchListings(LIVE_AUCTIONS_QUERY),
    searchListings(RECOMMENDED_QUERY),
  ]);
  return { categories, refurbished, auctions, recommended };
}
