// W5.5 (DESIGN.md §6.14) against the real API with the pretend payments. Each test has a seller and a buyer
// of its own; the order is made and paid through the API like the app, then the buyer uses the website:
// * Cancel before pickup with a reason → cancelled, the money given back.
// * At the door: the courier has it, and "a problem with the item" instead of the PIN → the problem state.
// * The open order's page follows the courier (picked up; delivered with the PIN) with its 15 s refresh.
import type { APIRequestContext } from '@playwright/test';
import { API_URL, expect, test } from './support/fixtures';
import { fitsScreen, listFixed, markPage, newSeller, samePage, sellerBrowser } from './support/offers';
import { staff } from './support/staff';

/** A new seller's listing, bought and paid by a new buyer through the API: the order id and the buyer. */
async function paidOrder(request: APIRequestContext, label: string) {
  const seller = await newSeller(request, 'Order Seller');
  const id = await listFixed(request, seller.token, label);
  const buyer = await newSeller(request, 'Order Buyer');
  const headers = { Authorization: `Bearer ${buyer.token}` };
  const ordered = await request.post(`${API_URL}/orders`, {
    headers,
    data: { listingId: id, delivery: { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' } },
  });
  expect(ordered.status(), 'ordering').toBeLessThan(300);
  const { id: orderId } = (await ordered.json()) as { id: string };
  expect((await request.post(`${API_URL}/orders/${orderId}/pay`, { headers, data: { cardToken: 'mock_visa_4242' } })).ok(), 'paying').toBe(true);
  return { orderId, listingId: id, buyer, headers };
}

async function courierHasIt(request: APIRequestContext, orderId: string) {
  const admin = await staff(request, 'admin');
  const courier = await staff(request, 'courier');
  expect((await request.post(`${API_URL}/admin/orders/${orderId}/assign`, { headers: admin.headers, data: { courierId: courier.id } })).ok()).toBe(true);
  expect((await request.post(`${API_URL}/courier/deliveries/${orderId}/picked-up`, { headers: courier.headers })).ok()).toBe(true);
  return courier;
}

test('cancel before pickup with a reason: cancelled, the money given back', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const { orderId, listingId, buyer } = await paidOrder(request, testInfo.project.name);
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);

  // From the list to the order's card.
  await page.goto(`/${lang}/orders`);
  const card = page.getByTestId(`order-${orderId}`);
  await expect(card).toHaveAttribute('data-status', 'escrow_held', { timeout: 15_000 });
  await expect(card.getByTestId('order-pin')).toBeVisible();
  await card.getByRole('link', { name: t('orders.cancel') }).click();
  await expect(page).toHaveURL(`/${lang}/orders/${orderId}/cancel`);

  const send = page.getByRole('button', { name: t('problem.cancelSubmit') });
  await expect(send).toBeDisabled();
  // "Another reason" needs a few words.
  const reasons = page.locator('fieldset button');
  await reasons.last().click();
  await expect(send).toBeDisabled();
  await page.getByLabel(t('problem.note')).fill('Bought one in a shop');
  await expect(send).toBeEnabled();
  await fitsScreen(page);
  await send.click();

  await expect(page.getByRole('status').filter({ hasText: t('problem.cancelDone') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/orders/${orderId}`);
  await expect(page.getByTestId(`order-${orderId}`)).toHaveAttribute('data-status', 'cancelled');
  await expect(page.getByTestId('order-cancelled')).toContainText(t('orders.cancelledRefund'));
  expect(((await (await request.get(`${API_URL}/listings/${listingId}`)).json()) as { status: string }).status).toBe('active');
  await page.context().close();
});

test('at the door: a problem with the item instead of the PIN', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const { orderId, buyer } = await paidOrder(request, testInfo.project.name);
  await courierHasIt(request, orderId);
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);

  await page.goto(`/${lang}/orders/${orderId}`);
  const card = page.getByTestId(`order-${orderId}`);
  await expect(card).toHaveAttribute('data-courier', 'picked_up', { timeout: 15_000 });
  await expect(card.getByRole('link', { name: t('orders.cancel') })).toHaveCount(0); // too late to cancel
  await card.getByRole('link', { name: t('orders.reportIssue') }).click();
  await expect(page).toHaveURL(`/${lang}/orders/${orderId}/problem`);
  await page.locator('fieldset button').first().click();
  await page.getByRole('button', { name: t('problem.issueSubmit') }).click();

  await expect(page.getByRole('status').filter({ hasText: t('problem.issueDone') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/orders/${orderId}`);
  await expect(page.getByTestId('order-issue')).toBeVisible();
  await expect(page.getByTestId(`order-${orderId}`).getByRole('link', { name: t('orders.reportIssue') })).toHaveCount(0);
  await page.context().close();
});

test('the open order follows the courier: picked up, then delivered with the PIN', async ({ browser, request, baseURL, lang }, testInfo) => {
  test.setTimeout(120_000);
  const { orderId, buyer, headers } = await paidOrder(request, testInfo.project.name);
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  await page.goto(`/${lang}/orders/${orderId}`);
  const card = page.getByTestId(`order-${orderId}`);
  await expect(card).toHaveAttribute('data-status', 'escrow_held', { timeout: 15_000 });
  await expect(card.locator('[data-done]')).toHaveCount(1);
  await markPage(page);

  const courier = await courierHasIt(request, orderId);
  await expect(card).toHaveAttribute('data-courier', 'picked_up', { timeout: 30_000 });
  await expect(card.locator('[data-done]')).toHaveCount(2);
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W5.5-order-${testInfo.project.name}.png`, fullPage: true });

  const { pin } = (await (await request.get(`${API_URL}/orders/${orderId}`, { headers })).json()) as { pin: string };
  expect((await request.post(`${API_URL}/courier/confirm-delivery`, { headers: courier.headers, data: { orderId, pin } })).ok()).toBe(true);
  await expect(card).toHaveAttribute('data-status', 'completed', { timeout: 30_000 });
  await expect(card.locator('a[href*="/listing/"]')).toHaveCount(0); // sold: the listing is deleted, nothing to open
  await expect(card.locator('[data-done]')).toHaveCount(3);
  await expect(page.getByTestId('order-pin')).toHaveCount(0);
  expect(await samePage(page)).toBe(true);
  await page.context().close();
});
