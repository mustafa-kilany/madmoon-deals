// W7.6 (DESIGN.md §6.20) against the real API: from a listing, "Report this listing" opens the report page
// with that listing on it; Send stays off until a reason is picked; the report reaches the team (read
// through the dashboard's API), the app's "thank you" shows and the page goes back to the listing.
// A person is reported the same way (?user=, from a conversation's menu).
import type { APIRequestContext } from '@playwright/test';
import { API_URL, DEMO_PASSWORD, expect, test } from './support/fixtures';
import { fitsScreen, listFixed, newSeller, sellerBrowser } from './support/offers';

async function staff(request: APIRequestContext) {
  const answer = await request.post(`${API_URL}/admin/auth/login`, { data: { email: 'admin@madmoondeals.com', password: DEMO_PASSWORD } });
  expect(answer.status(), 'the admin signing in').toBe(200);
  return { Authorization: `Bearer ${((await answer.json()) as { token: string }).token}` };
}

type Reported = { reasons: Record<string, number>; reports: { reason: string; details: string | null; reporter: { id: string } }[] };

test('a report from a listing reaches the team, with the app’s thank you', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Ziad Seller');
  const listingId = await listFixed(request, seller.token, testInfo.project.name);
  const me = await newSeller(request, 'Maha Reports');

  const page = await sellerBrowser(browser, testInfo, baseURL!, me.email);
  await page.goto(`/${lang}/listing/${listingId}`);
  const link = page.locator(`a[href="/${lang}/report?listing=${listingId}"]:visible`).first();
  await expect(link).toBeVisible({ timeout: 15_000 });
  await link.click();
  await expect(page).toHaveURL(`/${lang}/report?listing=${listingId}`);
  await expect(page.getByRole('heading', { level: 1, name: t('report.listingTitle') })).toBeVisible();
  await expect(page.getByTestId('reported-listing')).toContainText('Offer train');

  const send = page.getByRole('button', { name: t('report.submit') });
  await expect(send).toBeDisabled();
  await page.getByRole('button', { name: t('report.scam') }).click();
  await expect(page.getByRole('button', { name: t('report.scam') })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel(t('report.details')).fill('Asked me to pay outside the app');
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W7.6-report-${testInfo.project.name}.png` });
  await send.click();

  await expect(page.getByRole('status').filter({ hasText: t('report.thanks') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/listing/${listingId}`);

  // The team has it.
  const headers = await staff(request);
  const listings = (await (await request.get(`${API_URL}/admin/reports/listings`, { headers })).json()) as (Reported & {
    listing: { id: string };
  })[];
  const ours = listings.find(row => row.listing.id === listingId);
  expect(ours, 'the listing in the team’s reports').toBeTruthy();
  expect(ours!.reasons).toEqual({ scam: 1 });
  expect(ours!.reports[0]).toMatchObject({ reason: 'scam', details: 'Asked me to pay outside the app' });
  await page.context().close();
});

test('a person is reported the same way', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(60_000);
  const other = await newSeller(request, 'Basel Rude');
  const { id: otherId } = (await (await request.get(`${API_URL}/me`, { headers: { Authorization: `Bearer ${other.token}` } })).json()) as {
    id: string;
  };
  const me = await newSeller(request, 'Dana Reports');
  const page = await sellerBrowser(browser, testInfo, baseURL!, me.email);
  await page.goto(`/${lang}/report?user=${otherId}`);
  await expect(page.getByRole('heading', { level: 1, name: t('report.userTitle') })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: t('report.offensive') }).click();
  await page.getByRole('button', { name: t('report.submit') }).click();
  await expect(page.getByRole('status').filter({ hasText: t('report.thanks') })).toBeVisible();

  const users = (await (await request.get(`${API_URL}/admin/reports/users`, { headers: await staff(request) })).json()) as (Reported & {
    user: { id: string };
  })[];
  expect(users.find(row => row.user.id === otherId)?.reasons).toEqual({ offensive: 1 });
  await page.context().close();
});
