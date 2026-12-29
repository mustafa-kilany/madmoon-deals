// W10 Business RFPs against the real API (SANAD_MODE=fake: Sanad for Business approves straight away;
// RFP_MIN_NOTICE_SECONDS=5 in e2e/run.cjs, so a test can see a deadline pass). On a computer only:
// * A new account finds Business RFPs in the top bar, verifies its company through Sanad for Business and
//   comes back verified; posts an RFP with its document; another verified company asks a question and sends
//   a sealed bid through its own browser, which the requester sees only as a count; the requester answers.
// * After a deadline: the requester compares the bids, shortlists, awards one with a reason and the contract
//   (a PDF), and signs with Sanad for Business; the vendor signs; the contract is complete.
// * On a phone or a tablet the business side doesn't exist: no link to it, and its addresses go Home.
import type { APIRequestContext, Page } from '@playwright/test';
import { openMenu } from './support/auth';
import { API_URL, expect, test, waitUntilStarted } from './support/fixtures';
import { PASSWORD, fitsScreen, newSeller, sellerBrowser } from './support/offers';

const PDF = { name: 'RFP-Laptops.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% a test document\n%%EOF\n') };
const computerOnly = (name: string) => name.startsWith('phone');
/** The words with their {{values}} filled in. */
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key]));

type Person = { email: string; token: string };
const auth = (p: Person) => ({ Authorization: `Bearer ${p.token}` });

/** Verifies a person's company through the API and the fake Sanad for Business (as the phone browser page would). */
async function verifyByApi(request: APIRequestContext, person: Person) {
  const start = await request.post(`${API_URL}/business/verify`, { headers: auth(person), data: { consent: true } });
  expect(start.status(), 'starting Sanad for Business').toBe(200);
  const { redirectUrl } = (await start.json()) as { redirectUrl: string };
  expect((await request.get(redirectUrl, { maxRedirects: 0 })).status(), 'the fake Sanad for Business').toBe(200);
}

async function uploadByApi(request: APIRequestContext, person: Person, name = 'Proposal.pdf'): Promise<string> {
  const answer = await request.post(`${API_URL}/business/files`, { headers: auth(person), multipart: { file: { ...PDF, name } } });
  expect(answer.status(), 'uploading a document').toBe(201);
  return ((await answer.json()) as { id: string }).id;
}

/** Signs this page in as `email` (the cookie), from the website's origin, as its sign-in page does. */
async function signInPage(page: Page, baseURL: string, email: string) {
  const answer = await page.request.post(`${API_URL}/auth/login`, {
    data: { email, password: PASSWORD },
    headers: { Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' },
  });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
}

test('verify with Sanad for Business, post an RFP; another company asks and bids sealed', async ({ page, browser, request, baseURL, lang, t, shot }, testInfo) => {
  test.skip(computerOnly(testInfo.project.name), 'Business RFPs are on a computer only');
  test.setTimeout(120_000);
  const requester = await newSeller(request, 'RFP Requester');
  await signInPage(page, baseURL!, requester.email);

  // The top bar's link; an unverified account lands on verify, with the board's links off.
  await page.goto(`/${lang}`);
  await waitUntilStarted(page);
  await page.getByRole('link', { name: t('web.frame.business') }).click();
  await expect(page).toHaveURL(`/${lang}/business/verify`);
  await expect(page.getByRole('heading', { level: 1, name: t('web.business.verify.title') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('web.business.tabs.open') })).toHaveCount(0);
  const go = page.getByRole('button', { name: t('web.business.verify.withSanad') });
  await expect(go).toBeDisabled();
  await page.getByRole('checkbox').check();
  await shot('W10-verify');
  await go.click();

  // Sanad for Business → the API → back here verified, the company's record beside it.
  await expect(page.getByTestId('sanad-outcome')).toHaveText(t('web.business.verify.outcome.verified'), { timeout: 15_000 });
  await expect(page).toHaveURL(`/${lang}/business/verify`);
  const tellsUs = page.getByRole('region', { name: t('web.business.verify.tellsUs') });
  await expect(tellsUs.getByText(t('web.business.verifiedCompany'))).toBeVisible();
  await expect(tellsUs.getByText('Omar Haddad (General Manager)')).toBeVisible();

  // Post an RFP: the form's own checks first, then the document, then it's live on its own page.
  await page.getByRole('link', { name: t('web.business.post.button') }).first().click();
  await expect(page).toHaveURL(`/${lang}/business/new`);
  await page.getByRole('button', { name: t('web.business.post.publish') }).click();
  await expect(page.getByText(t('web.business.errors.title'))).toBeVisible();
  const title = `Supply 120 laptops ${testInfo.project.name} ${Date.now().toString(36)}`;
  await page.getByLabel(t('web.business.post.rfpTitle')).fill(title);
  await page.getByLabel(t('web.business.post.budgetMin')).fill('90000');
  await page.getByLabel(t('web.business.post.budgetMax')).fill('110000');
  await page.getByLabel(t('web.business.post.place')).fill('Amman, Irbid, Aqaba');
  await page.getByLabel(t('web.business.post.summary')).fill('120 business laptops with a 3-year on-site warranty.');
  await page.locator('input[type=file]').setInputFiles(PDF);
  await expect(page.getByText(PDF.name)).toBeVisible();
  await fitsScreen(page);
  await shot('W10-post');
  await page.getByRole('button', { name: t('web.business.post.publish') }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(t('web.business.rfp.yours'))).toBeVisible();
  const rfpId = page.url().split('/').pop()!;

  // Another company, in its own browser: the RFP on its board, a question, a sealed bid.
  const vendor = await newSeller(request, 'RFP Vendor');
  await verifyByApi(request, vendor);
  const other = await sellerBrowser(browser, testInfo, baseURL!, vendor.email);
  await other.goto(`/${lang}/business`);
  await other.getByRole('link', { name: title }).click();
  await expect(other).toHaveURL(`/${lang}/business/rfps/${rfpId}`);
  await other.getByLabel(t('web.business.qa.ask')).fill('Is a partial bid accepted?');
  await other.getByRole('button', { name: t('web.business.qa.send') }).click();
  await expect(other.getByText(t('web.business.qa.waiting'))).toBeVisible();
  await other.getByLabel(t('web.business.bid.price')).fill('98,400');
  await other.getByLabel(t('web.business.bid.days')).fill('30');
  await other.locator('input[type=file]').setInputFiles({ ...PDF, name: 'Petra-Proposal.pdf' });
  await expect(other.getByText('Petra-Proposal.pdf')).toBeVisible();
  await other.getByRole('button', { name: t('web.business.bid.submit') }).click();
  await expect(other.getByTestId('my-bid')).toBeVisible({ timeout: 15_000 });
  await other.screenshot({ path: `e2e/shots/W10-bid-${testInfo.project.name}.png`, fullPage: true });
  await other.context().close();

  // The requester: one bid, sealed (no price anywhere), and the question to answer.
  await page.reload();
  await expect(page.getByText(fill(t('web.business.rfp.bidsSealed'), { count: 1 }))).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('98400')).toHaveCount(0);
  await page.getByLabel(t('web.business.qa.answer')).fill('No. Bids must cover all 120 laptops.');
  await page.getByRole('button', { name: t('web.business.qa.publish'), exact: true }).click();
  await expect(page.getByText('No. Bids must cover all 120 laptops.', { exact: false })).toBeVisible();
  // Sealed: the bids' page says so, until the deadline.
  await page.goto(`/${lang}/business/rfps/${rfpId}/bids`);
  await expect(page.getByRole('heading', { name: t('web.business.bids.sealedTitle') })).toBeVisible();
  await shot('W10-rfp-sealed');
  // A computer's window made as narrow as a phone leaves the business side for Home.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page).toHaveURL(`/${lang}`, { timeout: 10_000 });
});

test('after the deadline: compare, shortlist, award with the contract, both sign with Sanad for Business', async ({ page, request, baseURL, lang, t, shot }, testInfo) => {
  test.skip(computerOnly(testInfo.project.name), 'Business RFPs are on a computer only');
  test.setTimeout(120_000);
  const [requester, vendor] = await Promise.all([newSeller(request, 'RFP Owner'), newSeller(request, 'RFP Winner')]);
  await Promise.all([verifyByApi(request, requester), verifyByApi(request, vendor)]);
  const closesAt = new Date(Date.now() + 10_000).toISOString();
  const title = `Office chairs ${testInfo.project.name} ${Date.now().toString(36)}`;
  const posted = await request.post(`${API_URL}/business/rfps`, {
    headers: auth(requester),
    data: { title, category: 'office', summary: 'Forty office chairs.', deliveryPlace: 'Amman', closesAt, openToAll: true, fileIds: [await uploadByApi(request, requester, 'RFP.pdf')] },
  });
  expect(posted.status(), 'posting the RFP').toBe(201);
  const rfpId = ((await posted.json()) as { id: string }).id;
  const bid = await request.put(`${API_URL}/business/rfps/${rfpId}/bid`, {
    headers: auth(vendor),
    data: { priceFils: 4_250_000, deliveryDays: 21, validUntil: new Date(Date.now() + 30 * 86_400_000).toISOString(), fileIds: [await uploadByApi(request, vendor)] },
  });
  expect(bid.status(), 'the vendor’s bid').toBe(200);
  // The deadline passes.
  await expect.poll(async () => ((await (await request.get(`${API_URL}/business/rfps/${rfpId}`, { headers: auth(requester) })).json()) as { phase: string }).phase, { timeout: 30_000 }).toBe('closed');

  await signInPage(page, baseURL!, requester.email);
  await page.goto(`/${lang}/business?view=mine`);
  await waitUntilStarted(page);
  await page.getByRole('link', { name: t('web.business.board.seeBids') }).click();
  await expect(page).toHaveURL(`/${lang}/business/rfps/${rfpId}/bids`);
  const row = page.getByTestId('bid-row');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('4250');
  await row.getByRole('button', { name: new RegExp(`^${t('web.business.bids.shortlist')}`) }).click();
  await expect(row.getByRole('button', { name: new RegExp(`^${t('web.business.bids.shortlisted')}`) })).toBeVisible();
  await shot('W10-bids');

  // Award: the reason and the contract, then the contract page.
  await row.getByRole('button', { name: new RegExp(`^${t('web.business.bids.award')}`) }).click();
  const confirm = page.getByRole('button', { name: t('web.business.award.confirm') });
  await expect(confirm).toBeDisabled();
  await page.getByLabel(t('web.business.award.reason')).fill('Lowest compliant price');
  await page.locator('input[type=file]').setInputFiles({ ...PDF, name: 'Contract.pdf' });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page).toHaveURL(`/${lang}/business/rfps/${rfpId}/contract`, { timeout: 15_000 });
  await expect(page.getByText('Lowest compliant price')).toBeVisible();

  // The requester signs with Sanad for Business, after agreeing; back here signed.
  const sign = page.getByRole('button', { name: t('web.business.contract.sign') });
  await expect(sign).toBeDisabled();
  await page.getByRole('checkbox').check();
  await sign.click();
  await expect(page.getByTestId('sanad-outcome')).toHaveText(t('web.business.contract.outcome.signed'), { timeout: 15_000 });
  await expect(page.getByTestId('my-side')).toContainText(fill(t('web.business.contract.signedAt'), { date: '' }).trim());
  await expect(page.getByTestId('their-side')).toContainText(t('web.business.contract.notSigned'));

  // The vendor signs (through the API, as its own browser would), and the contract is complete.
  const start = await request.post(`${API_URL}/business/rfps/${rfpId}/contract/sign`, { headers: auth(vendor), data: { consent: true } });
  expect((await request.get(((await start.json()) as { redirectUrl: string }).redirectUrl, { maxRedirects: 0 })).status()).toBe(200);
  await page.reload();
  await expect(page.getByText(t('web.business.contract.completeNote'))).toBeVisible({ timeout: 15_000 });
  await fitsScreen(page);
  await shot('W10-contract');
});

test('on a phone or a tablet the business side doesn’t exist: no link, and its addresses go Home', async ({ page, lang, t }, testInfo) => {
  test.skip(!computerOnly(testInfo.project.name), 'the phone views');
  for (const path of ['business', 'business/verify', 'business/new', 'business/rfps/anything/contract']) {
    await page.goto(`/${lang}/${path}`);
    await waitUntilStarted(page);
    await expect(page).toHaveURL(`/${lang}`);
  }
  await openMenu(page, t);
  await expect(page.getByRole('dialog').getByRole('link', { name: t('web.frame.business') })).toBeHidden();
});
