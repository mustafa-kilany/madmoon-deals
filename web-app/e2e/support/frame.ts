// For e2e/frame.spec.ts: a new customer of its own for each signed-in test, signed up through the API
// with the test API's fixed emailed code (e2e/run.cjs: DEV_EMAIL_CODE). The demo account's log-in is
// limited to 10 per 15 minutes (backend/src/modules/auth/routes.ts), which the other specs already use.
import { expect, type Page } from '@playwright/test';
import { API_URL } from './fixtures';

const CODE = '123456';

/** Signs this browser up as a new customer called `name`; returns the email. */
export async function signUpNewCustomer(page: Page, baseURL: string, name: string): Promise<string> {
  const email = `frame-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const headers = { Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' };
  const code = await page.request.post(`${API_URL}/auth/send-otp`, { data: { email }, headers });
  expect(code.status(), 'asking for the emailed code').toBe(204);
  const answer = await page.request.post(`${API_URL}/auth/signup`, {
    data: { name, email, password: 'Frame-check-2026', code: CODE, acceptTerms: true },
    headers,
  });
  expect(answer.status(), `signing up as ${email}`).toBe(201);
  return email;
}
