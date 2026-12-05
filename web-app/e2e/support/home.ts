// Helpers for the Home and Certified Refurbished specs (W3.2).
import type { Browser, Page } from '@playwright/test';
import { API_URL } from './fixtures';

type Localized = { ar: string; en: string };
export type ListingDto = { id: string; title: Localized; priceFils: number; brand?: string; auction?: { endsAt: string } };
export type ListingPageDto = { items: ListingDto[]; total: number; facets: { byCategory: Record<string, { types: string[]; brands: string[] }> } };

/** The API's answer, the same one the page asks for. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const answer = await page.request.get(`${API_URL}${path}`);
  if (!answer.ok()) throw new Error(`GET ${path}: ${answer.status()}`);
  return (await answer.json()) as T;
}

/** Puts listing ids in this browser's recently viewed (stores/history.ts) before the page starts. */
export async function seedRecentlyViewed(page: Page, ids: string[]) {
  await page.addInitScript(recentItemIds => {
    localStorage.setItem('history', JSON.stringify({ state: { recentItemIds, recentSearches: [] }, version: 0 }));
  }, ids);
}

/** Starts adding up the page's layout shifts (CLS) from the very first paint. Read with layoutShift(). */
export async function watchLayoutShift(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number };
    w.__shift = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!entry.hadRecentInput) w.__shift += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

/** How far the layout has moved so far, after two more frames so the last change is counted. */
export async function layoutShift(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>(done =>
        requestAnimationFrame(() => requestAnimationFrame(() => done((window as unknown as { __shift: number }).__shift))),
      ),
  );
}

/** A page with JavaScript off: what Google and WhatsApp read. The seeded photos answered here too. */
export async function pageWithoutScripts(browser: Browser, baseURL: string, viewport: { width: number; height: number } | null) {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport });
  await context.route(/^https:\/\/images\.unsplash\.com\//, route =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>' }),
  );
  return { page: await context.newPage(), close: () => context.close() };
}

/** "{{count}} results" with the number in it. */
export const fill = (words: string, values: Record<string, string | number>) =>
  words.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key]));

/**
 * The category photos come from the API's own address (/static/categories/…). The test API is plain
 * http, and the built site's security policy lets photos load from https only (src/security.ts,
 * "img-src 'self' https: data: blob:"), so here the browser blocks them and the tiles show the
 * category's line icon instead (CategoryImage's fallback). On the real site the API is https and they
 * load. Only those two messages are let through; anything else still fails the test.
 */
export const blockedCategoryPhoto = /static\/categories\/[\w-]+\.(jpg|png|webp).*(Content Security Policy| csp$)/;

/** The n-th value, or a clear failure when the seeded data has fewer. */
export function nth<T>(values: readonly T[], n: number, what: string): T {
  const value = values[n];
  if (value === undefined) throw new Error(`The seeded data has no ${what} at ${n}`);
  return value;
}
