// W4.1: sign up, log in, log out and the password reset through the website's own pages (PLAN.md W4.1
// Done when, DESIGN.md §6.9), in the four views, on the test API with its fixed emailed code. Log-in
// tests make their customer through the API first (support/auth.ts); RATE_LIMITED is a mocked answer.
import type { APIRequestContext } from '@playwright/test';
import { NEW_CUSTOMER_PASSWORD, signUpNewCustomer } from './support/accounts';
import { TEST_CODE, existingCustomer, newEmail, openMenu } from './support/auth';
import { API_URL, expect, test } from './support/fixtures';

/** A seeded fixed-price listing's id, by its English title (only read here, never changed). */
async function listingId(request: APIRequestContext, query: string) {
  const answer = await request.get(`${API_URL}/listings?q=${encodeURIComponent(query)}`);
  const { items } = (await answer.json()) as { items: { id: string; saleType: string }[] };
  const fixed = items.find(item => item.saleType === 'fixed');
  expect(fixed, `a listing for "${query}"`).toBeTruthy();
  return fixed!.id;
}

test("sign up from a listing's Pay now: the emailed code, signed in, back on that listing", async ({ page, request, lang, open, t, shot }) => {
  const id = await listingId(request, 'Kia Cerato');
  const listing = `/${lang}/listing/${id}`;
  await open(listing);
  await page.getByRole('link', { name: t('product.payNow') }).click();

  // The choice: the app's title, Email, the terms note; no Google or Apple button that does nothing yet.
  await expect(page.getByRole('heading', { level: 1, name: t('screens.auth') })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: t('legal.terms') })).toHaveAttribute('href', `/${lang}/legal/terms`);
  await expect(main.getByRole('link', { name: t('legal.privacy') })).toHaveAttribute('href', `/${lang}/legal/privacy`);
  await expect(page.getByText(t('auth.continueWithGoogle'))).toHaveCount(0);
  await expect(page.getByText(t('auth.continueWithApple'))).toHaveCount(0);
  await shot('W4.1-sign-in');
  await page.getByRole('link', { name: t('auth.continueWithEmail') }).click();

  await expect(page.getByRole('heading', { level: 1, name: t('auth.logInTitle') })).toBeVisible();
  await page.getByRole('button', { name: t('auth.noAccountAction') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('auth.signUpTitle') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account/email?mode=signup&next=${encodeURIComponent(listing)}`);

  const email = newEmail();
  await page.getByLabel(t('auth.fullName')).fill('Layla Web');
  await page.getByLabel(t('auth.email')).fill(email);
  await page.getByLabel(t('auth.password')).fill('Olive-grove-2026');
  await shot('W4.1-email-signup');
  await page.getByRole('button', { name: t('auth.createAccount') }).click();

  await expect(page.getByRole('heading', { level: 1, name: t('auth.enterOtp') })).toBeVisible();
  const code = page.getByLabel(t('auth.otpCode'));
  await expect(code).toBeFocused();
  await expect(code).toHaveAttribute('autocomplete', 'one-time-code');
  await code.fill(TEST_CODE);
  await page.getByRole('button', { name: t('auth.verifyAndSignIn') }).click();

  // Signed in, on the listing again, in place of the sign-in pages; Pay now now goes to checkout.
  await expect(page).toHaveURL(listing);
  await expect(page.getByText(t('auth.welcome').replace('{{name}}', 'Layla Web'))).toBeVisible();
  await expect(page.getByRole('link', { name: t('product.payNow') })).toHaveAttribute('href', `/${lang}/checkout/${id}`);
  const me = await page.request.get(`${API_URL}/me`);
  expect(((await me.json()) as { email: string }).email).toBe(email);
});

test('log in with Enter, come back to the private page, log out: the private page sends to sign-in again', async ({ page, baseURL, lang, open, t, shot }) => {
  const email = await existingCustomer(page, baseURL!, 'Omar Web');
  await open(`/${lang}/orders`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/orders`)}`);
  await page.getByRole('link', { name: t('auth.continueWithEmail') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('auth.logInTitle') })).toBeVisible();
  await shot('W4.1-email-login');

  await page.getByLabel(t('auth.email')).fill(email);
  await expect(page.getByLabel(t('auth.password'))).toHaveAttribute('autocomplete', 'current-password');
  await page.getByLabel(t('auth.password')).fill(NEW_CUSTOMER_PASSWORD);
  await page.getByLabel(t('auth.password')).press('Enter');
  await expect(page).toHaveURL(`/${lang}/orders`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.orderTracking') })).toBeVisible();

  await open(`/${lang}`);
  await openMenu(page, t);
  const loggedOut = page.waitForResponse(answer => answer.url() === `${API_URL}/auth/logout`);
  await page.getByRole('dialog').getByRole('button', { name: t('sidebar.logOut') }).click();
  expect((await loggedOut).status()).toBe(204);
  await expect(page).toHaveURL(`/${lang}`);
  await open(`/${lang}/orders`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/orders`)}`);
});

test("a wrong password shows the app's message and stays on the page", async ({ page, baseURL, lang, open, t, allowProblem }) => {
  allowProblem(/status of 401/);
  const email = await existingCustomer(page, baseURL!, 'Rana Web');
  await open(`/${lang}/account/email?mode=login`);
  await page.getByLabel(t('auth.email')).fill(email);
  await page.getByLabel(t('auth.password')).fill('not-the-password');
  await page.getByRole('button', { name: t('auth.logIn') }).click();
  await expect(page.getByRole('alert').filter({ hasText: t('errors.INVALID_CREDENTIALS') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account/email?mode=login`);
});

test("too many tries (RATE_LIMITED) shows the app's message", async ({ page, lang, open, t, allowProblem }) => {
  allowProblem(/status of 429/);
  await page.route(`${API_URL}/auth/login`, route =>
    route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Too many attempts' } }) }),
  );
  await open(`/${lang}/account/email?mode=login`);
  await page.getByLabel(t('auth.email')).fill(newEmail());
  await page.getByLabel(t('auth.password')).fill('anything-at-all');
  await page.getByRole('button', { name: t('auth.logIn') }).click();
  await expect(page.getByRole('alert').filter({ hasText: t('errors.RATE_LIMITED') })).toBeVisible();
});

test('forgot password: the emailed code and a new password sign in, and go on where log-in was going', async ({ page, baseURL, lang, open, t, shot }) => {
  const email = await existingCustomer(page, baseURL!, 'Huda Web');
  await open(`/${lang}/account/email?mode=login&next=${encodeURIComponent(`/${lang}/saved`)}`);
  await page.getByLabel(t('auth.email')).fill(email);
  await page.getByRole('link', { name: t('auth.forgotPassword') }).click();

  await expect(page.getByRole('heading', { level: 1, name: t('auth.forgotPassword') })).toBeVisible();
  await expect(page.getByLabel(t('auth.email'))).toHaveValue(email);
  await shot('W4.1-reset');
  await page.getByRole('button', { name: t('auth.sendCode') }).click();
  // The same words whether or not the email has an account.
  await expect(page.getByText(t('auth.resetCodeSent').replace('{{email}}', email))).toBeVisible();

  await page.getByLabel(t('auth.otpCode')).fill(TEST_CODE);
  await page.getByLabel(t('auth.newPassword')).fill('Fresh-figs-2026');
  await page.getByRole('button', { name: t('auth.resetAndSignIn') }).click();
  await expect(page).toHaveURL(`/${lang}/saved`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.saved') })).toBeVisible();

  // The new password is the one that works now.
  const headers = { Origin: new URL(baseURL!).origin, 'X-Requested-With': 'madmoon-web' };
  const old = await page.request.post(`${API_URL}/auth/login`, { data: { email, password: NEW_CUSTOMER_PASSWORD }, headers });
  expect(old.status()).toBe(401);
});

test('forgot password for an email with no account looks the same', async ({ page, lang, open, t }) => {
  await open(`/${lang}/account/reset-password`);
  const email = newEmail();
  await page.getByLabel(t('auth.email')).fill(email);
  await page.getByLabel(t('auth.email')).press('Enter');
  await expect(page.getByText(t('auth.resetCodeSent').replace('{{email}}', email))).toBeVisible();
  await expect(page.getByLabel(t('auth.otpCode'))).toBeFocused();
});

/** Addresses off this site that a `next` may try (lib/safeNext.ts): each must end on this site's home. */
const OFF_SITE = ['//evil.example/x', 'https://evil.example/x', '/\\evil.example/x'];

test('someone signed in who opens sign-in goes on to next, and a next off this site goes home', async ({ page, baseURL, lang, open }) => {
  await signUpNewCustomer(page, baseURL!, 'Sami Web');
  await open(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/saved`)}`);
  await expect(page).toHaveURL(`/${lang}/saved`);
  for (const next of OFF_SITE) {
    await open(`/${lang}/account/email?mode=login&next=${encodeURIComponent(next)}`);
    await expect(page, next).toHaveURL(`/${lang}`);
    expect(new URL(page.url()).origin, next).toBe(new URL(baseURL!).origin);
  }
});

test('a guest who logs in through the page with a next off this site lands on this site', async ({ page, baseURL, lang, open, t }) => {
  const email = await existingCustomer(page, baseURL!, 'Nour Web');
  for (const next of OFF_SITE) {
    await page.context().clearCookies();
    await open(`/${lang}/account/email?mode=login&next=${encodeURIComponent(next)}`);
    await page.getByLabel(t('auth.email')).fill(email);
    await page.getByLabel(t('auth.password')).fill(NEW_CUSTOMER_PASSWORD);
    await page.getByRole('button', { name: t('auth.logIn') }).click();
    await expect(page, next).toHaveURL(`/${lang}`);
    expect(new URL(page.url()).origin, next).toBe(new URL(baseURL!).origin);
  }
});

test("a wrong emailed code (INVALID_CODE) shows the app's message under the code", async ({ page, lang, open, t, allowProblem }) => {
  allowProblem(/status of 422/);
  await open(`/${lang}/account/email?mode=signup`);
  await page.getByLabel(t('auth.fullName')).fill('Ziad Web');
  await page.getByLabel(t('auth.email')).fill(newEmail());
  await page.getByLabel(t('auth.password')).fill('Olive-grove-2026');
  await page.getByRole('button', { name: t('auth.createAccount') }).click();
  const code = page.getByLabel(t('auth.otpCode'));
  await code.fill('000000');
  await page.getByRole('button', { name: t('auth.verifyAndSignIn') }).click();
  await expect(code).toHaveAttribute('aria-invalid', 'true');
  await expect(code).toHaveAccessibleDescription(t('errors.INVALID_CODE'));
  await expect(page).toHaveURL(`/${lang}/account/email?mode=signup`);
});

test("an email that already has an account (EMAIL_TAKEN) shows the app's message under the email", async ({ page, baseURL, lang, open, t, allowProblem }) => {
  allowProblem(/status of 409/);
  const email = await existingCustomer(page, baseURL!, 'Maha Web');
  await open(`/${lang}/account/email?mode=signup`);
  await page.getByLabel(t('auth.fullName')).fill('Maha Again');
  await page.getByLabel(t('auth.email')).fill(email);
  await page.getByLabel(t('auth.password')).fill('Olive-grove-2026');
  await page.getByRole('button', { name: t('auth.createAccount') }).click();
  // The code proves the mailbox first, so only its owner learns the email is taken (docs/API.md).
  await page.getByLabel(t('auth.otpCode')).fill(TEST_CODE);
  await page.getByRole('button', { name: t('auth.verifyAndSignIn') }).click();
  const field = page.getByLabel(t('auth.email'));
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(t('errors.EMAIL_TAKEN'));
  await expect(field).toBeFocused();
});
