// W5.4 (DESIGN.md §6.13) against the real API with the pretend payments (PAYMENT_MODE=fake: the card's last
// 4 digits choose: 0002 declined, 3155 the bank's card check, anything else paid). Each test has a seller and
// a buyer of its own (new accounts), so nothing is shared between views.
// * A fixed-price listing paid with a new card: one Pay on screen; the order's page with the PIN.
// * Declined: the app's message; the address corrected; the same order paid with another card, going to the
//   corrected address.
// * An accepted offer: its price is the one charged.
// * The bank's card check: its page, Approve, and back on the order's page with "paid" once.
// * The first time, the location fills the area (a faked position, the browser's question granted).
// * A precise location goes with the order, and the next checkout has it without asking, even in another browser.
import type { Page } from '@playwright/test';
import { API_URL, expect, test } from './support/fixtures';
import { ASKING_FILS, fitsScreen, listFixed, newSeller, sellerBrowser } from './support/offers';

type Words = (key: string) => string;

/** The Pay buttons on screen: exactly one (the bottom bar on a phone, the summary card on a computer). */
const payButtons = (page: Page, t: Words) => page.locator('button:visible', { hasText: t('checkout.pay').split('{{')[0]!.trim() });
const payButton = (page: Page, t: Words) => payButtons(page, t).first();

async function fillDelivery(page: Page, t: Words) {
  await page.getByLabel(t('checkout.phone')).fill('0791234567');
  await page.getByLabel(t('checkout.address')).fill('Mecca St, building 12, 3rd floor');
}

/** Opens checkout as a new buyer; the first-time location question is answered "I'll type it". */
async function openCheckout(page: Page, lang: string, t: Words, path: string, { skipPrompt = true } = {}) {
  await page.goto(`/${lang}/checkout/${path}`);
  await expect(page.getByRole('heading', { level: 1, name: t('checkout.title') })).toBeVisible({ timeout: 15_000 });
  if (skipPrompt) await page.getByRole('button', { name: t('checkout.locationPrompt.skip') }).click();
}

test('a fixed-price listing paid with a new card: the order’s page shows the PIN', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Fadi Seller');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Nada Buyer');
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);

  await openCheckout(page, lang, t, id);
  await expect(page.getByTestId('checkout-breakdown')).toContainText(lang === 'ar' ? '53.5' : '53.5'); // 50 + 1.5 + 2
  await expect(payButton(page, t)).toBeDisabled(); // no card yet
  await expect(payButtons(page, t), 'one Pay on screen').toHaveCount(1);
  await page.getByLabel(t('checkout.newCard')).fill('4242 4242 4242 4242');

  // Pay with the address missing: the fields say what's wrong, nothing is sent.
  await payButton(page, t).click();
  await expect(page.getByText(t('validation.phoneInvalid'))).toBeVisible();
  await fillDelivery(page, t);
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W5.4-checkout-${testInfo.project.name}.png`, fullPage: true });
  await payButton(page, t).click();

  await expect(page).toHaveURL(new RegExp(`/${lang}/orders/SA-\\d+$`), { timeout: 15_000 });
  const orderId = page.url().split('/').pop()!;
  const card = page.getByTestId(`order-${orderId}`);
  await expect(card).toHaveAttribute('data-status', 'escrow_held');
  await expect(page.getByTestId('order-pin')).toHaveText(/^\D*\d{4,6}\D*$/);
  const order = (await (await request.get(`${API_URL}/orders/${orderId}`, { headers: { Authorization: `Bearer ${buyer.token}` } })).json()) as {
    totalFils: number;
    pin: string;
  };
  expect(order.totalFils).toBe(53_500);
  await expect(page.getByTestId('order-pin')).toContainText(order.pin);

  // The details are remembered for next time: no question, the address filled in.
  const other = await listFixed(request, seller.token, `${testInfo.project.name}-2`);
  await page.goto(`/${lang}/checkout/${other}`);
  await expect(page.getByLabel(t('checkout.address'))).toHaveValue('Mecca St, building 12, 3rd floor', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: t('checkout.locationPrompt.skip') })).toHaveCount(0);
  await page.context().close();
});

test('declined: the app’s message, then the same order paid with another card, at the corrected address', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Sana Seller');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Zaid Declined');
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);

  await openCheckout(page, lang, t, id);
  await fillDelivery(page, t);
  const card = page.getByLabel(t('checkout.newCard'));
  await card.fill('4000 0000 0000 0002');
  await payButton(page, t).click();
  await expect(page.getByRole('alert').filter({ hasText: t('errors.PAYMENT_DECLINED') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/checkout/${id}`);

  // A typo seen after the decline: the corrected address is the one the courier gets.
  await page.getByLabel(t('checkout.address')).fill('Mecca St, building 14, 3rd floor');
  await card.fill('4242 4242 4242 4242');
  await payButton(page, t).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/orders/SA-\\d+$`), { timeout: 15_000 });
  const orders = (await (await request.get(`${API_URL}/me/orders`, { headers: { Authorization: `Bearer ${buyer.token}` } })).json()) as {
    status: string;
    delivery: { address: string };
  }[];
  expect(orders.map(o => o.status)).toEqual(['escrow_held']); // one order, paid on the second try
  expect(orders[0]!.delivery.address).toBe('Mecca St, building 14, 3rd floor');
  await page.context().close();
});

test('an accepted offer: its price is the one charged', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Rula Seller');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Tariq Offers');
  const offered = await request.post(`${API_URL}/listings/${id}/offers`, {
    headers: { Authorization: `Bearer ${buyer.token}` },
    data: { amountFils: 40_000 },
  });
  const { offer } = (await offered.json()) as { offer: { id: string } };
  const accepted = await request.post(`${API_URL}/offers/${offer.id}/respond`, {
    headers: { Authorization: `Bearer ${seller.token}` },
    data: { status: 'accepted' },
  });
  expect(accepted.ok(), 'the seller accepting').toBe(true);

  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  await openCheckout(page, lang, t, `${id}?offer=${offer.id}`);
  const breakdown = page.getByTestId('checkout-breakdown');
  await expect(breakdown).toContainText(t('checkout.agreedPrice'));
  await expect(breakdown).toContainText('43.2'); // 40 + 1.2 + 2
  await expect(breakdown).not.toContainText(String(ASKING_FILS / 1000 + 3.5));
  await fillDelivery(page, t);
  await page.getByLabel(t('checkout.newCard')).fill('4242 4242 4242 4242');
  await payButton(page, t).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/orders/SA-\\d+$`), { timeout: 15_000 });
  const orderId = page.url().split('/').pop()!;
  const order = (await (await request.get(`${API_URL}/orders/${orderId}`, { headers: { Authorization: `Bearer ${buyer.token}` } })).json()) as {
    totalFils: number;
    itemPriceFils: number;
  };
  expect(order.itemPriceFils).toBe(40_000);
  expect(order.totalFils).toBe(43_200);
  await page.context().close();
});

test('the bank’s card check: its page, Approve, and back on the order with “paid” once', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Ali Seller');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Mona Bank');
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);

  await openCheckout(page, lang, t, id);
  await fillDelivery(page, t);
  await page.getByLabel(t('checkout.newCard')).fill('4000 0000 0000 3155');
  await payButton(page, t).click();
  await expect(page.getByRole('heading', { name: 'Pretend bank card check' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: 'Approve' }).click();

  await expect(page).toHaveURL(new RegExp(`/${lang}/orders/SA-\\d+$`), { timeout: 15_000 }); // ?payment= already dropped
  await expect(page.getByTestId('payment-banner')).toHaveAttribute('data-outcome', 'paid');
  await expect(page.getByTestId('order-pin')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('order-pin')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('payment-banner')).toHaveCount(0); // once
  await page.context().close();
});

test('the first time, the location fills the area', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Hiba Seller');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Salt Buyer');
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  // At an area's centre, as the API gives it (a rough fix: the area only, so no maps lookup).
  const cities = (await (await request.get(`${API_URL}/cities`)).json()) as { id: string; lat: number; lng: number; name: { ar: string; en: string } }[];
  const area = cities.find(c => c.id === 'salt') ?? cities[cities.length - 1]!;
  await page.context().grantPermissions(['geolocation'], { origin: baseURL! });
  await page.context().setGeolocation({ latitude: area.lat, longitude: area.lng, accuracy: 2000 });

  await openCheckout(page, lang, t, id, { skipPrompt: false });
  await page.getByRole('button', { name: t('checkout.locationPrompt.use'), exact: true }).click();
  await expect(page.getByText(t('checkout.locatedArea'))).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: t('checkout.locationPrompt.use'), exact: true })).toHaveCount(0);
  await expect(page.locator('#checkout-cityId')).toContainText(area.name[lang as 'ar' | 'en']);
  await page.context().close();
});

test('a precise location is saved with the address and used again, even in another browser', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(120_000);
  const seller = await newSeller(request, 'Omar Seller');
  const first = await listFixed(request, seller.token, testInfo.project.name);
  const second = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Exact Buyer');
  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  await page.context().grantPermissions(['geolocation'], { origin: baseURL! });
  await page.context().setGeolocation({ latitude: 32.0391234, longitude: 35.7271234, accuracy: 15 });

  await openCheckout(page, lang, t, first, { skipPrompt: false });
  await page.getByRole('button', { name: t('checkout.locationPrompt.use'), exact: true }).click();
  await expect(page.getByTestId('delivery-spot')).toContainText(t('checkout.spotSaved'), { timeout: 15_000 });
  await fillDelivery(page, t);
  await page.getByRole('button', { name: t('location.useCurrent') }).click(); // the typed street stays or is filled again
  await expect(page.getByTestId('delivery-spot')).toBeVisible({ timeout: 15_000 });
  await fitsScreen(page);
  await page.getByLabel(t('checkout.newCard')).fill('4242 4242 4242 4242');
  await payButton(page, t).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/orders/SA-\\d+$`), { timeout: 15_000 });
  const headers = { Authorization: `Bearer ${buyer.token}` };
  const sent = (await (await request.get(`${API_URL}/orders/${page.url().split('/').pop()}`, { headers })).json()) as { delivery: { spot?: object; address: string } };
  expect(sent.delivery.spot).toEqual({ lat: 32.03912, lng: 35.72712 });
  await page.context().close();

  // Another browser has nothing saved: the last order's address and place, and no question.
  const other = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  await openCheckout(other, lang, t, second, { skipPrompt: false });
  await expect(other.getByTestId('delivery-spot')).toBeVisible({ timeout: 15_000 });
  await expect(other.getByLabel(t('checkout.address'))).toHaveValue(sent.delivery.address);
  await expect(other.getByRole('button', { name: t('checkout.locationPrompt.use'), exact: true })).toHaveCount(0);
  await other.getByRole('button', { name: t('checkout.spotRemoveLabel') }).click();
  await expect(other.getByTestId('delivery-spot')).toHaveCount(0);
  await other.context().close();
});
