// W6.3 (DESIGN.md §6.16, §6.17) against the real API, each test with a seller of its own:
// * Edit: the category, type and brand show locked; a new price is saved and shows on the listing.
// * Withdraw: asks first, then the listing's page is a 404.
// * The bank account: a wrong IBAN is refused before anything is sent; a right one with the password is
//   saved, and only its last 4 characters come back.
// * My sales: a sale moves along (get it ready → with the driver → delivered) as the courier's steps are
//   made through the API, without the page being loaded again.
import type { APIRequestContext } from '@playwright/test';
import { API_URL, DEMO_PASSWORD, expect, test } from './support/fixtures';
import { PASSWORD, fitsScreen, listFixed, markPage, newSeller, samePage, sellerBrowser } from './support/offers';

const jodText = (lang: string, jod: number) => `${jod} ${lang === 'ar' ? 'د.أ' : 'JOD'}`;

test('edit: the locked parts show, and a new price shows on the listing', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Yara Edits');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const page = await sellerBrowser(browser, testInfo, baseURL!, seller.email);

  // From the listing's own Edit button.
  await page.goto(`/${lang}/listing/${id}`);
  const edit = page.locator(`a[href="/${lang}/listing/${id}/edit"]:visible`).first();
  await expect(edit).toBeVisible({ timeout: 15_000 });
  await edit.click();
  await expect(page.getByRole('heading', { level: 1, name: t('editListing.title') })).toBeVisible();
  const fixed = page.getByTestId('edit-fixed');
  await expect(fixed).toContainText(t('addListing.category'));
  await expect(fixed).toContainText(t('addListing.itemType'));

  const price = page.getByLabel(t('addListing.priceJod'));
  await expect(price).toHaveValue('50');
  await price.fill('');
  await expect(page.getByRole('button', { name: t('editListing.save') })).toBeDisabled();
  await price.fill('45');
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W6.3-edit-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: t('editListing.save') }).click();

  await expect(page.getByRole('status').filter({ hasText: t('editListing.saved') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/listing/${id}`);
  await expect(page.locator('main')).toContainText(jodText(lang, 45));
  expect(((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { priceFils: number }).priceFils).toBe(45_000);
  await page.context().close();
});

test('withdraw: asks first, then the listing’s page is a 404', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Omar Withdraws');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const page = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await page.goto(`/${lang}/listing/${id}/edit`);

  await page.getByRole('button', { name: t('editListing.withdraw') }).click({ timeout: 15_000 });
  const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'));
  await expect(dialog).toContainText(t('editListing.withdrawTitle'));
  await dialog.getByRole('button', { name: t('editListing.withdraw') }).click();
  await expect(page.getByRole('status').filter({ hasText: t('editListing.withdrawn') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account`);

  const answer = await page.goto(`/${lang}/listing/${id}`);
  expect(answer?.status()).toBe(404);
  await page.context().close();
});

test('the bank account: a wrong IBAN is refused before sending; a saved one shows only its last 4', async ({
  browser,
  request,
  baseURL,
  lang,
  t,
}, testInfo) => {
  test.setTimeout(90_000);
  const seller = await newSeller(request, 'Lama Bank');
  const page = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  const sent: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/me/payout-account') && r.method() === 'PUT') sent.push(r.postData() ?? '');
  });

  // From My sales: no account yet, so it asks for one.
  await page.goto(`/${lang}/sales`);
  await expect(page.getByTestId('sales-add-bank')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('sales-add-bank').getByRole('link', { name: t('payout.add') }).click();
  await expect(page).toHaveURL(`/${lang}/sales/payout`);

  await page.getByLabel(t('payout.holder')).fill('Lama Haddad');
  const iban = page.getByLabel(t('payout.iban'));
  const password = page.getByLabel(t('payout.password'));
  const save = page.getByRole('button', { name: t('payout.save'), exact: true });

  // One digit wrong: the check fails, the message shows, Save stays off, nothing is sent.
  await iban.pressSequentially('jo94cbjo0010000000000131000303');
  await expect(iban).toHaveValue('JO94 CBJO 0010 0000 0000 0131 0003 03');
  await password.fill(PASSWORD);
  await expect(page.getByText(t('payout.ibanInvalid'))).toBeVisible();
  await expect(save).toBeDisabled();
  expect(sent).toHaveLength(0);

  // The right one.
  await iban.fill('JO94CBJO0010000000000131000302');
  await expect(page.getByText(t('payout.ibanInvalid'))).toHaveCount(0);
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: t('payout.saved') })).toBeVisible();
  expect(sent).toHaveLength(1);

  // The first account isn't a change: nothing is held.
  await expect(page.getByTestId('payout-iban')).toContainText('0302');
  await expect(page.getByTestId('payout-held')).toHaveCount(0);

  // A change warns first, then holds payouts for 24 hours.
  await page.getByRole('button', { name: t('payout.change') }).click();
  await expect(page.getByText(t('payout.changeWarning'))).toBeVisible();
  await page.getByLabel(t('payout.holder')).fill('Lama S. Haddad');
  await page.getByLabel(t('payout.iban')).fill('JO94CBJO0010000000000131000302');
  await page.getByLabel(t('payout.password')).fill(PASSWORD);
  await page.getByRole('button', { name: t('payout.save'), exact: true }).click();
  await expect(page.getByTestId('payout-held')).toBeVisible();
  expect(sent).toHaveLength(2);
  await page.reload();
  await expect(page.getByTestId('payout-iban')).toContainText('JO•• •••• •••• 0302', { timeout: 15_000 });
  await expect(page.locator('body')).not.toContainText('0131');
  const stored = (await (
    await request.get(`${API_URL}/me/payout-account`, { headers: { Authorization: `Bearer ${seller.token}` } })
  ).json()) as { account: { ibanLast4: string; iban?: string } };
  expect(stored.account.ibanLast4).toBe('0302');
  expect(JSON.stringify(stored)).not.toContain('0131');
  expect(stored.account.iban).toBeUndefined();
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W6.3-payout-${testInfo.project.name}.png` });
  await page.context().close();
});

const ADMIN = 'admin@madmoondeals.com';
const COURIER = 'courier@madmoondeals.com';

async function signIn(request: APIRequestContext, email: string, path = '/auth/login') {
  const answer = await request.post(`${API_URL}${path}`, { data: { email, password: DEMO_PASSWORD } });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
  const { token, user } = (await answer.json()) as { token: string; user?: { id: string } };
  return { id: user?.id ?? '', headers: { Authorization: `Bearer ${token}` } };
}

test('my sales: a sale moves along as the courier’s steps are made', async ({ browser, request, baseURL, lang, t }, testInfo) => {
  test.setTimeout(120_000);
  const seller = await newSeller(request, 'Hani Sells');
  const id = await listFixed(request, seller.token, testInfo.project.name);
  const buyer = await newSeller(request, 'Rami Buys');
  const buyerHeaders = { Authorization: `Bearer ${buyer.token}` };
  const ordered = await request.post(`${API_URL}/orders`, {
    headers: buyerHeaders,
    data: { listingId: id, delivery: { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' } },
  });
  expect(ordered.status(), 'ordering').toBeLessThan(300);
  const { id: orderId } = (await ordered.json()) as { id: string };
  const paid = await request.post(`${API_URL}/orders/${orderId}/pay`, { headers: buyerHeaders, data: { cardToken: 'mock_visa_4242' } });
  expect(paid.status(), 'paying').toBeLessThan(300);

  const page = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await page.goto(`/${lang}/sales`);
  const sale = page.getByTestId(`sale-${orderId}`);
  await expect(sale).toHaveAttribute('data-state', 'getReady', { timeout: 15_000 });
  await expect(sale).toContainText(t('sales.getReadyHint'));
  await markPage(page);

  const admin = await signIn(request, ADMIN, '/admin/auth/login');
  const courier = await signIn(request, COURIER);
  expect((await request.post(`${API_URL}/admin/orders/${orderId}/assign`, { headers: admin.headers, data: { courierId: courier.id } })).ok()).toBe(true);
  expect((await request.post(`${API_URL}/courier/deliveries/${orderId}/picked-up`, { headers: courier.headers })).ok()).toBe(true);
  await expect(sale).toHaveAttribute('data-state', 'withDriver', { timeout: 30_000 });
  await fitsScreen(page);
  await page.screenshot({ path: `e2e/shots/W6.3-sales-${testInfo.project.name}.png` });

  const orders = (await (await request.get(`${API_URL}/me/orders`, { headers: buyerHeaders })).json()) as { id: string; pin?: string }[];
  const pin = orders.find(o => o.id === orderId)?.pin;
  expect(pin, 'the buyer’s delivery PIN').toBeTruthy();
  expect((await request.post(`${API_URL}/courier/confirm-delivery`, { headers: courier.headers, data: { orderId, pin } })).ok()).toBe(true);
  await expect(sale).toHaveAttribute('data-state', 'delivered', { timeout: 30_000 });
  await expect(sale).toContainText(t('sales.payoutPending'));
  expect(await samePage(page)).toBe(true);
  await page.context().close();
});
