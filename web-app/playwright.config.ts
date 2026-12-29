import { defineConfig } from '@playwright/test';
import type { Options } from './e2e/support/fixtures';

// The website's browser tests (PLAN.md W2.3, PATTERNS.md §12). Run them with `npm run e2e`, which
// starts the API and the website they test first (e2e/run.cjs).
//
// The four views: a phone (390 × 844) and a computer (1280 × 800), each in Arabic and English.
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const computer = { viewport: { width: 1280, height: 800 } };

export default defineConfig<Options>({
  testDir: './e2e',
  outputDir: './e2e/results/output',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5185',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone-ar', use: { ...phone, lang: 'ar', locale: 'ar-JO' } },
    { name: 'phone-en', use: { ...phone, lang: 'en', locale: 'en-US' } },
    { name: 'computer-ar', use: { ...computer, lang: 'ar', locale: 'ar-JO' } },
    { name: 'computer-en', use: { ...computer, lang: 'en', locale: 'en-US' } },
  ],
});
