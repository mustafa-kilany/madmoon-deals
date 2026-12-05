// Helpers for browse.spec.ts (W3.3): what the API says a listing browser should show, so the specs
// compare the page with the server's own answers instead of numbers typed in.
import type { APIRequestContext } from '@playwright/test';
import { API_URL } from './fixtures';

type Page = {
  total: number;
  nextCursor: string | null;
  items: { id: string }[];
  facets: { byCategory: Record<string, { brands: string[] } | undefined> };
};

/** GET /listings with these search parameters. */
export async function listings(request: APIRequestContext, params: Record<string, string>): Promise<Page> {
  const answer = await request.get(`${API_URL}/listings?${new URLSearchParams(params)}`);
  if (!answer.ok()) throw new Error(`GET /listings ${answer.status()}`);
  return (await answer.json()) as Page;
}

/** "9 results" / "1 result", as the page writes it. */
export const resultsText = (t: (key: string) => string, total: number) =>
  t(total === 1 ? 'browse.resultsOne' : 'browse.resultsMany').replace('{{count}}', String(total));

/** A category's name in a language, from GET /categories. */
export async function categoryName(page: { request: APIRequestContext }, lang: 'ar' | 'en', id = 'mobiles'): Promise<string> {
  const categories = (await (await page.request.get(`${API_URL}/categories`)).json()) as { id: string; name: Record<string, string> }[];
  return categories.find(c => c.id === id)!.name[lang]!;
}

/**
 * The category photos come from the API's own address (/static/categories/…). The test API is plain
 * http and the built site's security policy loads photos from https only (src/security.ts), so here the
 * browser blocks them. Today they show as broken images: the server-rendered <img> fails before React
 * starts, so CategoryImage's line-icon fallback never runs (a kit bug in CategoryTile.tsx, to be fixed
 * after the merge). On the real https site they load. Only those messages are let through (as W3.2's
 * home spec does).
 */
export const blockedCategoryPhoto = /static\/categories\/[\w-]+\.(jpg|png|webp).*(Content Security Policy| csp$)/;
