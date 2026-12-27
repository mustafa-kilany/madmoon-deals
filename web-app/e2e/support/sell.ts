// Helpers for the sell form's spec (W6.1). Every test signs up a customer of its own through the API
// (support/accounts.ts), never the demo buyer. Listings go into Kids → Toys: no test report needed
// (that's W6.2), and no other spec counts that category (W3.3's browse spec counts mobiles live).
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';

const here = dirname(fileURLToPath(import.meta.url));

export const CATEGORY = 'kids';
export const TYPE = 'toys';

/** e2e/support/photos/<name>. */
export const photo = (name: string) => join(here, 'photos', name);
export const THREE_PHOTOS = ['toy-1.png', 'toy-2.png', 'toy-3.png'].map(photo);

export const isPhone = (project: string) => project.startsWith('phone');

/** Twelve words: two more than the app's rule asks for. */
export const DESCRIPTION = 'A wooden toy train with six cars, all wheels turn, no missing pieces.';
export const NINE_WORDS = 'A wooden toy train with six cars, wheels turn.';
export const ADDRESS = 'Wasfi Al-Tal St, building 40, 2nd floor';
export const PHONE = '0791234567';

/** A title nobody else's test uses, so the category's search finds just this one. */
export const uniqueTitle = (lang: string) => `Toy train ${lang} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Chooses files with the photo box's file field, as "Add Photo" does. */
export async function addPhotos(page: Page, files: Parameters<Locator['setInputFiles']>[0]) {
  await page.getByTestId('sell-photo-input').setInputFiles(files);
}

/** Waits until no photo is still uploading and `count` are there. */
export async function photosUploaded(page: Page, count: number) {
  await expect(page.getByTestId('sell-photo')).toHaveCount(count);
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 20_000 });
}

/** Fills every part but the photos, for a fixed-price toy. */
export async function fillTheRest(page: Page, t: (key: string) => string, title: string) {
  await page.getByLabel(t('addListing.title'), { exact: true }).fill(title);
  await page.getByLabel(t('addListing.description'), { exact: true }).fill(DESCRIPTION);
  await page.getByRole('combobox', { name: t('addListing.category') }).selectOption(CATEGORY);
  await page.getByRole('combobox', { name: t('addListing.itemType') }).selectOption(TYPE);
  await page.getByRole('button', { name: t('condition.good') }).click();
  await page.getByLabel(t('addListing.pickupAddress'), { exact: true }).fill(ADDRESS);
  await page.getByLabel(t('addListing.pickupPhone'), { exact: true }).fill(PHONE);
  await page.getByLabel(t('addListing.priceJod'), { exact: true }).fill('25');
}
