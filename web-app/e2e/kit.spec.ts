// W2.8: the kit page. On the development server (npm run e2e -- --dev kit): it starts with no console
// error in the four views, the grid's columns and the sheet's shape follow the screen's width, and a
// screenshot of each view goes to e2e/shots for the owner (W2.9). On a build (npm run e2e): 404.
import { expect, test } from './support/fixtures';

const dev = !!process.env.E2E_DEV;

test.describe('on the development server', () => {
  test.skip(!dev, 'the kit page exists on the development server only: npm run e2e -- --dev kit');

  test('the kit page starts with nothing wrong', async ({ page, lang, open, t, shot }) => {
    await open(`/dev/kit/${lang}`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1, name: t('web.kitTitle') })).toBeVisible();
    // Every section of the kit is there.
    await expect(page.locator('main > section')).toHaveCount(15);
    // The app's screenshot beside a section, when it's on this PC.
    const shot1 = page.getByRole('img', { name: `${t('web.kitInTheApp')} 08-category` });
    if (await shot1.count()) {
      await shot1.scrollIntoViewIfNeeded(); // loaded lazily, as it comes into view
      await expect.poll(() => shot1.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    await shot('W2.8-kit');
  });

  test('the grid shows 2, 3, 4 and 5 columns as the screen widens', async ({ page, open }, testInfo) => {
    test.skip(testInfo.project.name !== 'computer-en', 'one view, resized');
    await open('/dev/kit/en');
    const grid = page.getByTestId('kit-grid').locator('ul').first();
    const columns = () => grid.evaluate(ul => getComputedStyle(ul).gridTemplateColumns.split(' ').length);
    for (const [width, count] of [
      [390, 2],
      [700, 3],
      [1100, 4],
      [1300, 5],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(columns, { message: `${width} px` }).toBe(count);
    }
  });

  test('a sheet comes up from the bottom on a phone and is a centred window on a computer', async ({ page, open, t }, testInfo) => {
    test.skip(testInfo.project.name !== 'computer-en', 'one view, resized');
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height });
      await open('/dev/kit/en');
      await page.getByRole('button', { name: t('filters.moreOptions') }).click();
      const sheet = page.getByRole('dialog', { name: t('filters.moreOptions') });
      await expect(sheet).toBeVisible();
      const box = (await sheet.boundingBox())!;
      if (width === 390) {
        expect(Math.round(box.width)).toBe(390);
        expect(Math.round(box.y + box.height)).toBe(height);
      } else {
        expect(Math.round(box.width)).toBe(448); // max-w-md
        expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
        expect(box.y + box.height).toBeLessThan(height - 20);
      }
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(page.getByRole('button', { name: t('filters.moreOptions') })).toBeFocused();
    }
  });
});

test('a built site has no kit page', async ({ page, lang, allowProblem }) => {
  test.skip(dev, 'on a build only: npm run e2e');
  allowProblem(/status of 404/); // Chrome prints the 404 itself in the console
  const answer = await page.goto(`/dev/kit/${lang}`);
  expect(answer?.status()).toBe(404);
});
