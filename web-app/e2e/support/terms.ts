// Putting a test customer back on an old terms version (PLAN.md W4.5). The API has no way to do it: sign-up
// always records the current LEGAL_VERSION, and POST /me/terms takes only the current one. So this writes
// the test database directly, with the backend's own Prisma CLI (`prisma db execute`), the way e2e/run.cjs
// prepares that database: the backend's .env DATABASE_URL with the run's own database name (E2E_DB, which
// heavy.cjs sets per worktree). It refuses any database whose name doesn't end in _test.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { API_URL, expect } from './fixtures';

const here = dirname(fileURLToPath(import.meta.url));
const backend = process.env.E2E_BACKEND_DIR ?? join(here, '../../../backend');
const dbName = process.env.E2E_DB ?? 'madmoon_web_e2e_test';

/** An older version than any the app has shipped. */
export const OLD_TERMS_VERSION = '2000-01-01';

function testDatabaseUrl(): string {
  if (!/^[a-z0-9_]+_test$/.test(dbName)) throw new Error(`Not a test database: ${dbName}`);
  const env = readFileSync(join(backend, '.env'), 'utf8');
  const found = env.match(/^DATABASE_URL="?([^"\r\n]+)"?/m)?.[1];
  if (!found) throw new Error('No DATABASE_URL in the backend .env');
  const url = new URL(found);
  url.pathname = `/${dbName}`;
  return url.toString();
}

/** Puts the account with this email on an old terms version (null: none at all), as if it accepted long ago. */
export function putOnOldTerms(email: string, version: string | null = OLD_TERMS_VERSION) {
  // Only the addresses signUpNewCustomer makes, and a plain version: nothing else goes into the SQL.
  if (!/^web-[a-z0-9-]+@example\.com$/.test(email)) throw new Error(`Not a test customer: ${email}`);
  if (version !== null && !/^[0-9-]+$/.test(version)) throw new Error(`Not a version: ${version}`);
  const sql = `UPDATE "User" SET "termsVersion" = ${version === null ? 'NULL' : `'${version}'`} WHERE "email" = '${email}';`;
  execFileSync('npx prisma db execute --stdin', {
    cwd: backend,
    // The backend's prisma.config.ts reads DATABASE_URL; one already set wins over its .env.
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    input: sql,
    shell: true,
    stdio: ['pipe', 'ignore', 'pipe'],
    timeout: 60_000,
  });
}

/**
 * Accepts the current terms for whoever this browser is signed in as (POST /me/terms), as the prompt does.
 * The seed gives the demo accounts the current version (backend/scripts/seed-terms.ts), so the prompt
 * doesn't ask them; a spec that signs one in to test something else may still call this, as a safeguard
 * (a database seeded before the terms changed).
 */
export async function acceptCurrentTerms(page: Page, baseURL: string) {
  const { version } = (await (await page.request.get(`${API_URL}/legal`)).json()) as { version: string };
  const headers = { Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' };
  const answer = await page.request.post(`${API_URL}/me/terms`, { data: { version }, headers });
  expect(answer.status(), 'accepting the current terms').toBe(200);
}
