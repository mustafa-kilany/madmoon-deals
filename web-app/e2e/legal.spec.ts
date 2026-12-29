// W3.7: terms and privacy. Both documents in both languages show the app's own text and version
// (@app/legal): the version line and every section heading. They are rendered on the server (whole
// with JavaScript off) and open to Google; any other document is a real 404.
import { LEGAL_VERSION, legalDocs, type LegalDocId } from '@app/legal';
import { expect, test, waitUntilStarted } from './support/fixtures';

const docs: LegalDocId[] = ['terms', 'privacy'];

/** The version line as the page shows it: the date kept left to right (ltr(), DESIGN.md §5). */
const versionLine = (words: string) => words.replace('{{version}}', `⁦${LEGAL_VERSION}⁩`);

for (const id of docs) {
  test(`${id}: the version line and every section heading, on a page Google may list`, async ({ page, lang, t, shot }) => {
    const doc = legalDocs[id];
    const answer = await page.goto(`/${lang}/legal/${id}`);
    await waitUntilStarted(page);
    expect(answer?.status()).toBe(200);
    // Each page carries its own nonce: no shared cache may keep it (PATTERNS.md §4.6).
    expect(answer?.headers()['cache-control']).toBe('no-cache');

    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page).toHaveTitle(`${doc.title[lang]} | ${t('common.appName')}`);
    // Indexed: only signed-in pages, searches, sold listings and "coming soon" stay out (PATTERNS.md §10).
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(doc.title[lang]);
    await expect(page.getByText(versionLine(t('legal.version')), { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(doc.sections.map(section => section.title[lang]));

    await shot(`W3.7-${id}`);
  });
}

test.describe('with JavaScript off, as Google reads it', () => {
  test.use({ javaScriptEnabled: false });

  test('both documents arrive whole from the server', async ({ page, lang, t, allowProblem }) => {
    // With JavaScript off, Chromium refuses the page's own scripts and reports each as a failed request.
    allowProblem(/^request failed: GET \S+\/assets\/\S+\.js csp$/);
    for (const id of docs) {
      const doc = legalDocs[id];
      const answer = await page.goto(`/${lang}/legal/${id}`);
      expect(answer?.status(), id).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(doc.title[lang]);
      await expect(page.getByText(versionLine(t('legal.version')), { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(doc.sections.map(section => section.title[lang]));
      for (const section of doc.sections) {
        await expect(page.getByText(section.body[lang], { exact: true }), section.title.en).toBeVisible();
      }
    }
  });
});

test('any other document is a real 404, with the way home', async ({ page, lang, t, allowProblem }) => {
  allowProblem(/status of 404/); // Chrome prints the 404 itself in the console
  // `sanad`: the consent text sits beside the documents in @app/legal but isn't one. `constructor`: an
  // object lookup on the documents would find it.
  for (const doc of ['cookies', 'sanad', 'TERMS', 'constructor']) {
    const answer = await page.goto(`/${lang}/legal/${doc}`);
    expect(answer?.status(), doc).toBe(404);
    await expect(page.getByText(t('web.notFound'))).toBeVisible();
    await expect(page.getByRole('link', { name: t('web.goHome') })).toBeVisible();
  }
});

test('the back button, a 44 px target, goes home from a page opened from a link', async ({ page, lang, open, t }) => {
  await open(`/${lang}/legal/privacy`);
  const back = page.getByRole('button', { name: t('common.back') });
  const box = await back.boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page).toHaveURL(new RegExp(`/${lang}$`));
});
