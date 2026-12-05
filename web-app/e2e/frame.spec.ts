// The frame around every page (PLAN.md W3.1): headers, the bottom bar, the menu, the footer and the
// language switch. The language switch test moved here from home.spec.ts, so the frame (W3.1) and the
// home page (W3.2) each have a spec of their own and can be built side by side.
import { expect, test } from './support/fixtures';

test('the language switch opens the same page in the other language', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  await page.getByRole('link', { name: t('web.otherLanguage') }).click();
  const other = lang === 'ar' ? 'en' : 'ar';
  await expect(page).toHaveURL(new RegExp(`/${other}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', other);
});
