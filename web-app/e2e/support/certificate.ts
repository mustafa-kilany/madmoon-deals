// Helpers for the test report's spec (W6.2). The backend's development reader (backend/src/modules/
// certificates/fakeOcr.ts) "reads" a passing report for whatever device is sent, so each report photo
// only has to be a real, new picture: the server refuses a photo it has seen on another listing
// (already_used, by its look), so every test draws its own.
//
// Listings go into Electronics → Laptops: with phones the only type that needs a report, and no other
// spec counts that category (browse counts Mobiles live).
import { randomBytes } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';

export const CATEGORY = 'electronics';
export const TYPE = 'laptops';
/** Passes with the development reader. */
export const PASSING = { brand: 'Dell', model: 'XPS 13' };
export const OTHER_MODEL = 'XPS 15';

/** A new paper-coloured PNG with a pattern of its own (360 × 480), as { name, mimeType, buffer }. */
export function reportPhoto() {
  const width = 360;
  const height = 480;
  const cells = randomBytes(9 * 8);
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x++) {
      const cell = cells[Math.floor((y / height) * 8) * 9 + Math.floor((x / width) * 9)]!;
      const ink = 120 + (cell % 120) + ((x * 7 + y * 13) % 9);
      row.set([ink, ink, Math.min(255, ink + 20)], 1 + x * 3);
    }
    rows.push(row);
  }
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return { name: 'report.png', mimeType: 'image/png', buffer };
}

/** Chooses `value` in a searchable list (brand, model): its box, then the option. */
export async function pick(page: Page, label: string, value: string) {
  // The box is named by its label, and "label: value" once something is chosen.
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await page.getByRole('button', { name: new RegExp(`^${escaped}(: .*)?$`) }).click();
  await page.getByRole('option', { name: value, exact: true }).click();
  await expect(page.getByRole('button', { name: `${label}: ${value}`, exact: true })).toBeVisible();
}

/** The shop's report instead of the settings screenshot the form starts with. */
export const chooseShopReport = (page: Page, t: (key: string) => string) => page.getByText(t('certificate.kind.shop_certificate'), { exact: true }).click();

/** Electronics → Laptops, then the brand and model. */
export async function chooseDevice(page: Page, t: (key: string) => string, device: { brand: string; model: string }) {
  await page.getByRole('combobox', { name: t('addListing.category') }).selectOption(CATEGORY);
  await page.getByRole('combobox', { name: t('addListing.itemType') }).selectOption(TYPE);
  await pick(page, t('addListing.brand'), device.brand);
  await pick(page, t('addListing.model'), device.model);
}

/** Chooses a report photo through the browser's file chooser, opened by `button` ("Add certificate photo" or "Use another photo"). */
export async function addReport(page: Page, button: Locator, photo = reportPhoto()) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(photo);
  // A computer reads the photo itself first (a few seconds, longer on a busy machine); phones send it at once.
  await expect(page.getByTestId('sell-certificate-result')).toBeVisible({ timeout: 60_000 });
  return photo;
}
