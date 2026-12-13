// W7.2 (DESIGN.md §6.19) against the real API: a new customer opens Help & support from the menu's
// address, sees the support email, and writes to the team; the message reaches the team (read through the
// dashboard's API), and the team's reply, sent with POST /admin/support/:userId/messages, shows live on
// the same page. From an order, the box starts with "About order …".
import type { APIRequestContext } from '@playwright/test';
import { API_URL, DEMO_PASSWORD, expect, test } from './support/fixtures';
import { fitsScreen, liveUp, markPage, newSeller, samePage, sellerBrowser } from './support/offers';

async function staff(request: APIRequestContext) {
  const answer = await request.post(`${API_URL}/admin/auth/login`, { data: { email: 'admin@madmoondeals.com', password: DEMO_PASSWORD } });
  expect(answer.status(), 'the admin signing in').toBe(200);
  return { Authorization: `Bearer ${((await answer.json()) as { token: string }).token}` };
}

test('a message reaches the team and their reply shows live', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const me = await newSeller(request, 'Huda Asks');
  const { id: userId } = (await (await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${me.token}` } })).json()) as {
    id: string;
  };

  const page = await sellerBrowser(browser, testInfo, baseURL!, me.email);
  await page.goto(`/${lang}/support`);
  await expect(page.getByRole('heading', { level: 1, name: t('support.title') })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('support-email')).toHaveAttribute('href', /^mailto:.+@.+/);
  await liveUp(page);
  await markPage(page);

  // Write to the team.
  const box = page.getByRole('textbox', { name: t('support.placeholder') });
  await box.fill('My parcel has not arrived yet');
  await page.getByRole('button', { name: t('chats.send') }).click();
  await expect(box).toHaveValue('');
  const mine = page.getByTestId('support-message').filter({ hasText: 'My parcel has not arrived yet' });
  await expect(mine).toHaveAttribute('data-mine', 'true');

  // The team has it.
  const headers = await staff(request);
  const thread = (await (await request.get(`${API_URL}/admin/support/${userId}`, { headers })).json()) as {
    messages: { text: string; fromSupport: boolean }[];
  };
  expect(thread.messages).toEqual([expect.objectContaining({ text: 'My parcel has not arrived yet', fromSupport: false })]);

  // Their reply, live, on the same page.
  const replied = await request.post(`${API_URL}/admin/support/${userId}/messages`, { headers, data: { text: 'We are on it, sorry' } });
  expect(replied.status(), 'the team replying').toBeLessThan(300);
  const theirs = page.getByTestId('support-message').filter({ hasText: 'We are on it, sorry' });
  await expect(theirs).toBeVisible({ timeout: 20_000 });
  await expect(theirs).not.toHaveAttribute('data-mine');
  await expect(theirs).toContainText(t('support.team'));
  expect(await samePage(page)).toBe(true);
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W7.2-support-${testInfo.project.name}.png` });
  await page.context().close();
});

test('from an order, the box starts with its number', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  const me = await newSeller(request, 'Sara Order');
  const page = await sellerBrowser(browser, testInfo, baseURL!, me.email);
  await page.goto(`/${lang}/support?order=SA-123456`);
  const box = page.getByRole('textbox', { name: t('support.placeholder') });
  await expect(box).toBeVisible({ timeout: 15_000 });
  await expect(box).toHaveValue(t('support.aboutOrder').replace('{{id}}', 'SA-123456'));
  await page.context().close();
});
