// Production settings and CORS (SECURITY_PLAN S0.4, S0.8): the server refuses to
// start in production with unsafe settings; only the dashboard's own origin gets
// CORS headers, and only on /v1/admin.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

const ADMIN_ORIGIN = 'https://admin.madmoondeals.example';
const WEB_ORIGIN = 'https://madmoondeals.example';
process.env.ADMIN_ORIGIN = ADMIN_ORIGIN; // before the app reads its settings
process.env.WEB_ORIGIN = WEB_ORIGIN;
let base = '';
let server: Server;
let disconnect: () => Promise<void>;

before(async () => {
  const { app } = await import('../app');
  const { prisma } = await import('../db');
  disconnect = () => prisma.$disconnect();
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
after(async () => {
  server.close();
  await disconnect();
});

const GOOD_1 = 'kW3vN8pQzR1xT6yU9aB2cD5eF7gH0jL4mS';
const GOOD_2 = 'Zq9Xw2Ev7Rt4Yu1Io6Pa3Sd8Fg5Hj0Kl';

/** Starts the settings check alone with these variables; its exit code and output. */
function startWith(vars: Record<string, string>) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', '-e', "import('./src/env.ts').then(() => console.log('started'))"], {
    env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: GOOD_1, ID_HASH_SECRET: GOOD_2, PUBLIC_URL: 'https://api.madmoondeals.com', STORAGE: 's3', S3_ENDPOINT: 'https://s3.example.com', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', S3_PUBLIC_BUCKET: 'pub', S3_PRIVATE_BUCKET: 'priv', FILES_PUBLIC_URL: 'https://files.madmoondeals.com', RATE_LIMIT_MULTIPLIER: '1', DEV_EMAIL_CODE: '', MAIL_MODE: 'postmark', POSTMARK_SERVER_TOKEN: 'x', SANAD_MODE: 'off', PAYMENT_MODE: 'off', GEOCODER: 'off', OCR_MODE: 'paddle', ADMIN_2FA: 'on', WEB_ORIGIN: 'https://madmoondeals.com', ...vars },
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

test('S0.4 production needs an https PUBLIC_URL', () => {
  const missing = startWith({ PUBLIC_URL: '' });
  assert.equal(missing.code, 1);
  assert.match(missing.out, /PUBLIC_URL/);
  assert.equal(startWith({ PUBLIC_URL: 'http://api.madmoondeals.com' }).code, 1);
  const ok = startWith({ PUBLIC_URL: 'https://api.madmoondeals.com' });
  assert.match(ok.out, /started/);
});

test('S1.1 production refuses weak or missing secrets', () => {
  for (const [vars, setting] of [
    [{ JWT_SECRET: 'ci-only-secret-not-used-anywhere-else-0123456789' }, 'JWT_SECRET'], // a placeholder
    [{ JWT_SECRET: 'a'.repeat(64) }, 'JWT_SECRET'], // long, but not random
    [{ JWT_SECRET: 'short' }, 'JWT_SECRET'],
    [{ ID_HASH_SECRET: '' }, 'ID_HASH_SECRET'],
    [{ ID_HASH_SECRET: GOOD_1 }, 'ID_HASH_SECRET'], // the same as JWT_SECRET
  ] as const) {
    const r = startWith(vars);
    assert.equal(r.code, 1, JSON.stringify(vars));
    assert.match(r.out, new RegExp(setting));
  }
  assert.match(startWith({}).out, /started/);
});

test('a blank line in the host’s settings means “not set”', () => {
  assert.match(startWith({ SENTRY_DSN: '', ADMIN_ORIGIN: '' }).out, /started/);
});

test('S0.5 production needs cloud storage with a separate private bucket', () => {
  assert.match(startWith({ STORAGE: 'local' }).out, /STORAGE=s3 is required/);
  assert.match(startWith({ S3_SECRET_ACCESS_KEY: '' }).out, /S3_ENDPOINT/);
  assert.match(startWith({ S3_PRIVATE_BUCKET: 'pub' }).out, /own private bucket/);
  assert.match(startWith({ FILES_PUBLIC_URL: 'http://files.madmoondeals.com' }).out, /must be https/);
});

test('production refuses the pretend certificate reader, which accepts everything', () => {
  const r = startWith({ OCR_MODE: 'fake' });
  assert.equal(r.code, 1);
  assert.match(r.out, /OCR_MODE=fake/);
});

test('S5.2 the demo seed refuses to run in production', () => {
  const r = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/seed.ts'], {
    env: {
      ...process.env, NODE_ENV: 'production', JWT_SECRET: GOOD_1, ID_HASH_SECRET: GOOD_2, PUBLIC_URL: 'https://api.madmoondeals.com', STORAGE: 's3', S3_ENDPOINT: 'https://s3.example.com',
      S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', S3_PUBLIC_BUCKET: 'pub', S3_PRIVATE_BUCKET: 'priv', FILES_PUBLIC_URL: 'https://files.madmoondeals.com', RATE_LIMIT_MULTIPLIER: '1', DEV_EMAIL_CODE: '',
      MAIL_MODE: 'postmark', POSTMARK_SERVER_TOKEN: 'x', SANAD_MODE: 'off', PAYMENT_MODE: 'off', GEOCODER: 'off', OCR_MODE: 'paddle', ADMIN_2FA: 'on', WEB_ORIGIN: 'https://madmoondeals.com',
    },
    encoding: 'utf8',
  });
  assert.equal(r.status, 1);
  assert.match(`${r.stdout}${r.stderr}`, /Refusing/);
});

test('S0.8 CORS: only the dashboard origin, only on /v1/admin', async () => {
  const preflight = (origin: string, path = '/admin/me') =>
    fetch(base + path, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' } });

  const ours = await preflight(ADMIN_ORIGIN);
  assert.equal(ours.status, 204);
  assert.equal(ours.headers.get('access-control-allow-origin'), ADMIN_ORIGIN);
  assert.match(ours.headers.get('access-control-allow-headers') ?? '', /Authorization/);

  const evil = await fetch(`${base}/admin/me`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  // The app's endpoints never send CORS headers to the dashboard (the phone app needs none).
  const app = await fetch(`${base}/categories`, { headers: { Origin: ADMIN_ORIGIN } });
  assert.equal(app.headers.get('access-control-allow-origin'), null);
});

test('W1.1 CORS: the website origin on the customer API, with the cookie, never on /v1/admin', async () => {
  const preflight = (origin: string, path: string, method = 'POST') =>
    fetch(base + path, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': 'content-type, x-requested-with, x-device-id' },
    });

  const ours = await preflight(WEB_ORIGIN, '/offers');
  assert.equal(ours.status, 204);
  assert.equal(ours.headers.get('access-control-allow-origin'), WEB_ORIGIN);
  assert.equal(ours.headers.get('access-control-allow-credentials'), 'true');
  for (const header of ['Content-Type', 'X-Requested-With', 'X-Device-Id'])
    assert.match(ours.headers.get('access-control-allow-headers') ?? '', new RegExp(header));
  // A real answer carries the same, and says it depends on the origin, for caches.
  const listings = await fetch(`${base}/categories`, { headers: { Origin: WEB_ORIGIN } });
  assert.equal(listings.status, 200);
  assert.equal(listings.headers.get('access-control-allow-origin'), WEB_ORIGIN);
  assert.equal(listings.headers.get('access-control-allow-credentials'), 'true');
  assert.match(listings.headers.get('vary') ?? '', /Origin/);

  // Any other origin, or a look-alike, gets nothing: the browser then refuses to show the answer.
  for (const origin of ['https://evil.example', 'https://madmoondeals.example.evil.com', 'http://madmoondeals.example', 'null']) {
    const other = await fetch(`${base}/categories`, { headers: { Origin: origin } });
    assert.equal(other.headers.get('access-control-allow-origin'), null, origin);
    assert.equal(other.headers.get('access-control-allow-credentials'), null, origin);
    assert.match(other.headers.get('vary') ?? '', /Origin/, origin);
  }
  const evilPreflight = await preflight('https://evil.example', '/offers');
  assert.equal(evilPreflight.headers.get('access-control-allow-origin'), null);

  // The website is never allowed on the admin API, and the dashboard keeps its own headers.
  const admin = await preflight(WEB_ORIGIN, '/admin/me', 'GET');
  assert.equal(admin.headers.get('access-control-allow-origin'), null);
  assert.equal(admin.headers.get('access-control-allow-credentials'), null);
  const dashboard = await preflight(ADMIN_ORIGIN, '/admin/me', 'GET');
  assert.equal(dashboard.headers.get('access-control-allow-origin'), ADMIN_ORIGIN);
  assert.equal(dashboard.headers.get('access-control-allow-credentials'), null);
});

test('W1.1 production needs the website origin, on https', () => {
  const missing = startWith({ WEB_ORIGIN: '' });
  assert.equal(missing.code, 1);
  assert.match(missing.out, /WEB_ORIGIN \(https:\/\/…, the customer website\) is required/);
  const plain = startWith({ WEB_ORIGIN: 'http://madmoondeals.com' });
  assert.equal(plain.code, 1);
  assert.match(plain.out, /WEB_ORIGIN/);
  assert.match(startWith({ WEB_ORIGIN: 'https://madmoondeals.com/' }).out, /started/);
});
