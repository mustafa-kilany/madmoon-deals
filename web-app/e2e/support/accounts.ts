// A new customer of its own for each signed-in test, signed up through the API with the test API's
// fixed emailed code (e2e/run.cjs: DEV_EMAIL_CODE), so the browser holds that customer's session cookie.
// Use this rather than signIn() with the demo buyer: the demo accounts' log-in is limited to 10 per email
// per 15 minutes (backend/src/modules/auth/routes.ts), and the existing specs already use most of it.
import { expect, type Page } from '@playwright/test';
import { API_URL } from './fixtures';

const CODE = '123456';
export const NEW_CUSTOMER_PASSWORD = 'Frame-check-2026';

/** Signs this browser up as a new customer called `name`; returns the email. */
export async function signUpNewCustomer(page: Page, baseURL: string, name: string): Promise<string> {
  const email = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const headers = { Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' };
  const code = await page.request.post(`${API_URL}/auth/send-otp`, { data: { email }, headers });
  expect(code.status(), 'asking for the emailed code').toBe(204);
  const answer = await page.request.post(`${API_URL}/auth/signup`, {
    data: { name, email, password: NEW_CUSTOMER_PASSWORD, code: CODE, acceptTerms: true },
    headers,
  });
  expect(answer.status(), `signing up as ${email}`).toBe(201);
  return email;
}
