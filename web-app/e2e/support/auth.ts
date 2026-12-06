// For e2e/auth.spec.ts (W4.1): the sign-in pages, driven the way a person does. Accounts for log-in
// tests are made through the API first (./accounts.ts), then the browser forgets them (no cookie) so the
// page itself has to sign in.
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './accounts';
import { expect } from './fixtures';

/** The test API's fixed emailed code (e2e/run.cjs: DEV_EMAIL_CODE), for sign-up and password reset. */
export const TEST_CODE = '123456';

export const newEmail = () => `web-auth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

/** A customer that exists, with this browser signed out again; returns the email (password: NEW_CUSTOMER_PASSWORD). */
export async function existingCustomer(page: Page, baseURL: string, name: string): Promise<string> {
  const email = await signUpNewCustomer(page, baseURL, name);
  await page.context().clearCookies();
  return email;
}

/** Desktop: the account button in the top bar; phone: Home's menu button. Both open the side menu. */
export async function openMenu(page: Page, t: (key: string) => string) {
  const phone = (page.viewportSize()?.width ?? 0) < 1024;
  await page.getByRole('button', { name: t(phone ? 'home.openMenu' : 'web.frame.account') }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
