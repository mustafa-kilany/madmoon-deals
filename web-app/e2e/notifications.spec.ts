// W7.1 (DESIGN.md §6.18) against the real API: a seller waits on Home; another account makes an offer on
// their listing, and the bell's dot appears live, without the page loading again. Opening the inbox shows
// the offer's notification and reads them all (the dot goes); the notification opens the conversation.
import { API_URL, expect, test } from './support/fixtures';
import { fitsScreen, listFixed, liveUp, markPage, newSeller, samePage, sellerBrowser } from './support/offers';

test('an offer adds a notification and the dot appears live; opening the inbox clears it and the row opens the chat', async ({
  browser,
  request,
  baseURL,
  lang,
  t,
}, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Nour Seller');
  const listingId = await listFixed(request, seller.token, testInfo.project.name);

  // The seller on Home: the bell, no dot.
  const page = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await page.goto(`/${lang}`);
  const bell = page.locator('[data-testid=notification-bell]:visible').first();
  await expect(bell).toBeVisible();
  await expect(page.getByTestId('notification-dot')).toHaveCount(0);
  await liveUp(page);
  await markPage(page);

  // Another account offers 40 JOD, through the API like the app.
  const buyer = await newSeller(request, 'Omar Buyer');
  const offered = await request.post(`${API_URL}/listings/${listingId}/offers`, {
    headers: { Authorization: `Bearer ${buyer.token}` },
    data: { amountFils: 40_000 },
  });
  expect(offered.status(), 'making the offer').toBe(201);
  const { chatId } = (await offered.json()) as { chatId: string };

  // The dot, live: the same page.
  await expect(page.locator('[data-testid=notification-dot]:visible')).toHaveCount(1, { timeout: 20_000 });
  expect(await samePage(page)).toBe(true);
  await expect(bell).toHaveAttribute('aria-label', t('notifications.openUnread').replace('{{count}}', '1'));

  // The inbox: the offer, and opening it reads them all.
  await bell.click();
  await expect(page).toHaveURL(`/${lang}/notifications`);
  await expect(page.getByRole('heading', { level: 1, name: t('notifications.title') })).toBeVisible();
  const row = page.getByTestId('notifications').getByRole('link');
  await expect(row).toHaveCount(1);
  await expect(row).toHaveAttribute('href', `/${lang}/chats/${chatId}`);
  await expect(row).toContainText(lang === 'ar' ? 'عرض جديد' : 'New offer');
  await expect(page.getByTestId('notification-dot')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId('notification-unread')).toHaveCount(0, { timeout: 15_000 });
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W7.1-notifications-${testInfo.project.name}.png` });

  // The notification opens the conversation.
  await row.click();
  await expect(page).toHaveURL(`/${lang}/chats/${chatId}`);
  await page.context().close();
});

test('a new account sees the empty inbox', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  const someone = await newSeller(request, 'Rana Empty');
  const page = await sellerBrowser(browser, testInfo, baseURL!, someone.email);
  await page.goto(`/${lang}/notifications`);
  await expect(page.getByText(t('notifications.empty'))).toBeVisible();
  await page.context().close();
});
