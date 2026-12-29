// The demo admin and the demo courier, signed in once per test run and shared by every spec and worker.
// The test API allows 10 sign-ins per email in 15 minutes, and several specs move orders along through
// them (W5.5 orders, W6.3 sales, W7.2 support, W7.6 reports): one sign-in each per run keeps them all
// under it. The first worker to ask signs in and writes the answer to a file named after this run
// (E2E_RUN_ID from run.cjs); the others wait for that file. A new run means a new API, so new sign-ins.
import { closeSync, existsSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type APIRequestContext } from '@playwright/test';
import { API_URL, DEMO_PASSWORD } from './fixtures';

export type StaffAuth = { id: string; headers: { Authorization: string } };

const WHO = {
  admin: { email: 'admin@madmoondeals.com', path: '/admin/auth/login' },
  courier: { email: 'courier@madmoondeals.com', path: '/auth/login' },
} as const;

const runId = () => process.env.E2E_RUN_ID ?? `pid-${process.ppid}`;
const fileOf = (who: keyof typeof WHO) => join(tmpdir(), `madmoon-e2e-${runId()}-${who}.json`);

async function signIn(request: APIRequestContext, who: keyof typeof WHO): Promise<StaffAuth> {
  const { email, path } = WHO[who];
  const answer = await request.post(`${API_URL}${path}`, { data: { email, password: DEMO_PASSWORD } });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
  const { token, user } = (await answer.json()) as { token: string; user?: { id: string } };
  return { id: user?.id ?? '', headers: { Authorization: `Bearer ${token}` } };
}

const cache = new Map<string, Promise<StaffAuth>>();

/** The admin's or the courier's token for this run: signed in at most once. */
export function staff(request: APIRequestContext, who: keyof typeof WHO): Promise<StaffAuth> {
  const key = `${runId()}-${who}`;
  let auth = cache.get(key);
  if (!auth) {
    auth = shared(request, who);
    cache.set(key, auth);
  }
  return auth;
}

async function shared(request: APIRequestContext, who: keyof typeof WHO): Promise<StaffAuth> {
  const file = fileOf(who);
  const lock = `${file}.lock`;
  let mine = false;
  try {
    closeSync(openSync(lock, 'wx')); // only one worker gets this
    mine = true;
  } catch {
    // Another worker is signing in.
  }
  if (mine) {
    const auth = await signIn(request, who);
    writeFileSync(`${file}.tmp`, JSON.stringify(auth));
    renameSync(`${file}.tmp`, file); // whole, never half-written
    return auth;
  }
  await expect.poll(() => existsSync(file), { message: `waiting for the ${who}'s sign-in`, timeout: 30_000 }).toBe(true);
  return JSON.parse(readFileSync(file, 'utf8')) as StaffAuth;
}
