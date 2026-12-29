// What every browser test gets (PATTERNS.md §12). Import `test` and `expect` from here, never
// from @playwright/test directly:
//
// * `lang`: the view's language ('ar' or 'en', from playwright.config.ts).
// * Every test fails on a console error, a hydration warning, an uncaught error or a failed request
//   that it didn't say to expect (`allowProblem(/…/)`).
// * `open(path)`: goes to a page and waits until it has started in the browser.
// * `t(key)`: the words a person sees, from the app's and the website's i18n files.
// * `shot(name)`: a screenshot into e2e/shots/<name>-<view>.png (not committed), to put beside the app's.
// * `signIn(email)`: signs in through the API with the website's cookie (not through the pages).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';

export type Lang = 'ar' | 'en';
export type Options = { lang: Lang };

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:4100/v1';
/** The seeded accounts' password (backend/scripts/seed.ts). */
export const DEMO_PASSWORD = 'madmoon1234';
export const BUYER = 'ahmad@madmoondeals.com';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const readJson = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8')) as Record<string, unknown>;
const words: Record<Lang, Record<string, unknown>> = {
  ar: { ...readJson('../frontend/src/i18n/ar.json'), web: readJson('src/i18n/ar.json') },
  en: { ...readJson('../frontend/src/i18n/en.json'), web: readJson('src/i18n/en.json') },
};

/** 'common.appName' → the words in that language; throws on a key that doesn't exist. */
export function wordsFor(lang: Lang) {
  return (key: string): string => {
    const value = key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], words[lang]);
    if (typeof value !== 'string') throw new Error(`No words for ${key} in ${lang}`);
    return value;
  };
}

type Fixtures = {
  allowProblem: (pattern: RegExp) => void;
  open: (path: string) => Promise<void>;
  t: (key: string) => string;
  shot: (name: string) => Promise<void>;
  signIn: (email?: string) => Promise<void>;
};

/** Network failures that only mean a page moved on before a request finished. */
const harmless = /net::ERR_ABORTED/;

/**
 * Every page asks GET /me when it starts (W2.4); for a guest the API answers 401, which Chrome prints
 * as a console error. That one, and only that one, is how it should be.
 */
const guestAnswer = (text: string, url: string) => /status of 401/.test(text) && url === `${API_URL}/me`;

export const test = base.extend<Options & Fixtures & { problems: { list: string[]; allowed: RegExp[] } }>({
  lang: ['ar', { option: true }],

  problems: async ({}, use) => {
    await use({ list: [], allowed: [] });
  },

  page: async ({ page, problems }, use) => {
    // The seeded listings' photos are on the internet (images.unsplash.com): answer them here with a
    // plain square, so the tests don't need the internet and a network blip can't fail them.
    await page.route(/^https:\/\/images\.unsplash\.com\//, route =>
      route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>' }),
    );
    page.on('console', message => {
      const text = message.text();
      if (message.type() === 'error' && guestAnswer(text, message.location().url)) return;
      if (message.type() === 'error' || /hydrat/i.test(text)) problems.list.push(`console ${message.type()}: ${text}`);
    });
    page.on('pageerror', error => problems.list.push(`uncaught: ${error.message}`));
    page.on('requestfailed', request => {
      const failure = request.failure()?.errorText ?? '';
      if (!harmless.test(failure)) problems.list.push(`request failed: ${request.method()} ${request.url()} ${failure}`);
    });
    page.on('response', response => {
      if (response.status() >= 500) problems.list.push(`answer ${response.status()}: ${response.request().method()} ${response.url()}`);
    });
    await use(page);
    const unexpected = problems.list.filter(problem => !problems.allowed.some(pattern => pattern.test(problem)));
    expect(unexpected, 'console errors, hydration warnings, uncaught errors or failed requests').toEqual([]);
  },

  allowProblem: async ({ problems }, use) => {
    await use(pattern => problems.allowed.push(pattern));
  },

  open: async ({ page }, use) => {
    await use(async path => {
      await page.goto(path);
      await waitUntilStarted(page);
    });
  },

  t: async ({ lang }, use) => {
    await use(wordsFor(lang));
  },

  shot: async ({ page }, use, testInfo) => {
    await use(async name => {
      await page.screenshot({ path: join(here, '../shots', `${name}-${testInfo.project.name}.png`), fullPage: true });
    });
  },

  signIn: async ({ page, baseURL }, use) => {
    await use(async (email = BUYER) => {
      // As the website's sign-in page will: from the website's origin, with its header (W1.2, W1.3).
      const answer = await page.request.post(`${API_URL}/auth/login`, {
        data: { email, password: DEMO_PASSWORD },
        headers: { Origin: new URL(baseURL!).origin, 'X-Requested-With': 'madmoon-web' },
      });
      expect(answer.status(), `signing in as ${email}`).toBe(200);
    });
  },
});

/** root.tsx marks <html data-hydrated> once React has started in the browser. */
export async function waitUntilStarted(page: Page) {
  await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
}

export { expect };
