// The new-terms prompt (PLAN.md W4.5): a customer on an old terms version gets a window that blocks
// everything behind it (no click, no Tab, no Esc, on every page) until they accept, which removes it for
// good, or log out from it. The documents open inside it. Each test has a new customer of its own
// (BOARD §4.7), put on an old version in the test database (e2e/support/terms.ts).
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './support/accounts';
import { putOnOldTerms } from './support/terms';
import { API_URL, expect, test } from './support/fixtures';

/** Its own journeys run in all four views; logging out on a phone in Arabic and a computer in English. */
const notMainView = (project: string) => project === 'phone-en' || project === 'computer-ar';

const whoAmI = async (page: Page) => {
  const answer = await page.request.get(`${API_URL}/me`);
  return answer.ok() ? ((await answer.json()) as { termsVersion?: string }) : null;
};

/** The middle of a link of the page behind that the prompt doesn't cover, in the window as it is. */
const linkBesidePrompt = (page: Page) =>
  page.evaluate(() => {
    const prompt = document.querySelector('dialog[open]')!.getBoundingClientRect();
    for (const link of Array.from(document.querySelectorAll('a'))) {
      const box = link.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const inWindow = box.width > 0 && x > 0 && y > 0 && x < innerWidth && y < innerHeight;
      const covered = x >= prompt.left && x <= prompt.right && y >= prompt.top && y <= prompt.bottom;
      if (inWindow && !covered && !link.closest('dialog')) return { x, y };
    }
    return null;
  });

/** Where the focus is: in the prompt, nowhere (the browser's own bar, after the last button), or on the page behind. */
const focusPlace = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return 'nowhere';
    return active.closest('dialog[open]') ? 'prompt' : 'page';
  });

test('the prompt blocks everything behind it; the documents open in it; accepting removes it for good', async ({ page, baseURL, lang, open, t, shot }) => {
  const email = await signUpNewCustomer(page, baseURL!, 'Old Terms');
  putOnOldTerms(email);
  await open(`/${lang}`);

  const prompt = page.getByRole('dialog', { name: t('legal.updateTitle') });
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText(t('legal.updateBody'));
  // It's a modal: the page's own h1 is still the only one, and the focus starts in the prompt, at its title.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(prompt.getByRole('heading', { level: 2, name: t('legal.updateTitle') })).toBeFocused();
  await shot('W4.5-terms-prompt');

  // The keyboard can't reach the page: Tab goes round the prompt's buttons (by way of the browser's own
  // bar after the last one, as a modal does), and Esc (even twice) doesn't close it.
  const places: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    places.push(await focusPlace(page));
  }
  expect(places, 'Tab never reaches the page behind').not.toContain('page');
  expect(places.filter(place => place === 'prompt').length, 'Tab goes round the prompt').toBeGreaterThanOrEqual(8);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(prompt).toBeVisible();

  // A press on the page behind it reaches nothing.
  const behind = await linkBesidePrompt(page);
  expect(behind, 'a link of the page beside the prompt').not.toBeNull();
  await page.mouse.click(behind!.x, behind!.y);
  await expect(page).toHaveURL(new RegExp(`/${lang}$`));
  await expect(prompt).toBeVisible();

  // Another page asks too.
  await open(`/${lang}/account`);
  await expect(prompt).toBeVisible();

  // The terms open inside it, and Back comes back to its button.
  await prompt.getByRole('button', { name: t('legal.terms') }).click();
  const terms = page.getByRole('dialog', { name: t('legal.terms') });
  await expect(terms).toBeVisible();
  await expect(terms.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await shot('W4.5-terms-reading');
  await terms.getByRole('button', { name: t('common.back') }).click();
  await expect(prompt.getByRole('button', { name: t('legal.terms') })).toBeFocused();

  // Accepting: the prompt goes, the focus goes to the page, and the account is on the current version.
  await prompt.getByRole('button', { name: t('legal.accept') }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  const current = ((await (await page.request.get(`${API_URL}/legal`)).json()) as { version: string }).version;
  expect((await whoAmI(page))?.termsVersion).toBe(current);

  // For good: not after a reload, nor on another page.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await open(`/${lang}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('logging out from the prompt goes home, signed out, without it', async ({ page, baseURL, lang, open, t }, testInfo) => {
  test.skip(notMainView(testInfo.project.name), 'phone-ar and computer-en');
  const email = await signUpNewCustomer(page, baseURL!, 'No Terms');
  // An account from before consent was asked for: no version at all.
  putOnOldTerms(email, null);
  await open(`/${lang}/saved`);

  const prompt = page.getByRole('dialog', { name: t('legal.updateTitle') });
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: t('sidebar.logOut') }).click();
  await expect(page).toHaveURL(`/${lang}`);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => whoAmI(page), { message: 'the session has ended' }).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('session'))).not.toContain('No Terms');
});

test('a customer on the current terms is never asked', async ({ page, baseURL, lang, open }, testInfo) => {
  test.skip(notMainView(testInfo.project.name), 'phone-ar and computer-en');
  await signUpNewCustomer(page, baseURL!, 'New Terms');
  await open(`/${lang}/account`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
