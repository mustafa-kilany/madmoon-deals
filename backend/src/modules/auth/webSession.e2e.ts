// W1.2 (web-app/PLAN.md, SECURITY_PLAN S12.2): the customer website's session is a cookie its
// scripts can't read; the phone keeps its token. Both are the same Session rows, so everything that
// ends a phone's session ends the website's.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

const WEB_ORIGIN = 'https://madmoondeals.example';
process.env.WEB_ORIGIN = WEB_ORIGIN; // before the app reads its settings

const { prisma } = await import('../../db');
const { PASSWORD, newPerson, startApi } = await import('../../lib/testkit');
const { SESSION_COOKIE } = await import('./webSession');

const api = startApi();
const emails = ['web-hala@test.madmoondeals.com', 'web-omar@test.madmoondeals.com', 'web-new@test.madmoondeals.com'];

before(() => api.ready);
after(async () => {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  api.close();
  await prisma.$disconnect();
});

/** A request as the website's page in a browser makes it: its Origin, and the cookie if it has one. */
async function fromSite(method: string, path: string, body?: unknown, cookie?: string) {
  const r = await api.raw(path, {
    method,
    headers: {
      Origin: WEB_ORIGIN,
      'X-Requested-With': 'madmoon-web',
      ...(cookie && { Cookie: `${SESSION_COOKIE}=${cookie}` }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : undefined, setCookie: r.headers.get('set-cookie') ?? '' };
}

/** The session token in a Set-Cookie header. */
const tokenIn = (setCookie: string) => new RegExp(`${SESSION_COOKIE}=([^;]+)`).exec(setCookie)?.[1];

test('signing in on the website: a cookie scripts can’t read, and no token in the answer', async () => {
  const hala = await newPerson(api, emails[0]!);
  const r = await fromSite('POST', '/auth/login', { email: hala.email, password: PASSWORD });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.id, hala.id);
  assert.equal(r.body.token, undefined, 'the token never reaches page scripts');

  const cookie = r.setCookie;
  assert.ok(tokenIn(cookie), cookie);
  assert.match(cookie, /^__Host-madmoon_session=/);
  assert.match(cookie, /; HttpOnly/i);
  assert.match(cookie, /; Secure/i);
  assert.match(cookie, /; SameSite=Lax/i);
  assert.match(cookie, /; Path=\//);
  assert.doesNotMatch(cookie, /Domain=/i, '__Host- cookies have no Domain: never sent to other subdomains');
  assert.match(cookie, /Max-Age=5184000/, '60 days, like the app');

  const me = await fromSite('GET', '/me', undefined, tokenIn(cookie));
  assert.equal(me.status, 200);
  assert.equal(me.body.id, hala.id);
});

test('the phone is unchanged: a token in the answer, no cookie', async () => {
  const r = await api.raw('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emails[0], password: PASSWORD }),
  });
  const body = (await r.json()) as { token?: string };
  assert.equal(r.status, 200);
  assert.ok(body.token);
  assert.equal(r.headers.get('set-cookie'), null);
});

test('another site gets no cookie', async () => {
  const r = await api.raw('/auth/login', {
    method: 'POST',
    headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emails[0], password: PASSWORD }),
  });
  assert.equal(r.headers.get('set-cookie'), null);
});

test('signing up on the website gets the cookie too', async () => {
  const r = await fromSite('POST', '/auth/signup', { name: 'Webby', email: emails[2], password: 'longenough', acceptTerms: true, code: '123456' });
  assert.equal(r.status, 201);
  assert.equal(r.body.token, undefined);
  const me = await fromSite('GET', '/me', undefined, tokenIn(r.setCookie));
  assert.equal(me.body.email, emails[2]);
});

test('log-out ends the session and clears the cookie; the old cookie is refused and cleared', async () => {
  const signIn = await fromSite('POST', '/auth/login', { email: emails[0], password: PASSWORD });
  const token = tokenIn(signIn.setCookie)!;
  const out = await fromSite('POST', '/auth/logout', undefined, token);
  assert.equal(out.status, 204);
  assert.match(out.setCookie, /__Host-madmoon_session=;/);
  assert.match(out.setCookie, /Expires=Thu, 01 Jan 1970/);

  const again = await fromSite('GET', '/me', undefined, token);
  assert.equal(again.status, 401);
  assert.match(again.setCookie, /__Host-madmoon_session=;/, 'a dead cookie is dropped');
});

test('a password reset on the phone ends the website’s session', async () => {
  const omar = await newPerson(api, emails[1]!);
  const signIn = await fromSite('POST', '/auth/login', { email: omar.email, password: PASSWORD });
  const token = tokenIn(signIn.setCookie)!;
  assert.equal((await fromSite('GET', '/me', undefined, token)).status, 200);

  const reset = await api.call('POST', '/auth/reset-password', null, { email: omar.email, password: 'another-long-one', code: '123456' });
  assert.equal(reset.status, 200);
  assert.equal((await fromSite('GET', '/me', undefined, token)).status, 401);
});

test('a suspended account is refused with the cookie, as with the token', async () => {
  const signIn = await fromSite('POST', '/auth/login', { email: emails[2], password: 'longenough' });
  const token = tokenIn(signIn.setCookie)!;
  await prisma.user.update({ where: { email: emails[2] }, data: { suspended: true } });
  const r = await fromSite('GET', '/me', undefined, token);
  assert.equal(r.status, 403);
  await prisma.user.update({ where: { email: emails[2] }, data: { suspended: false } });
});

test('the cookie never opens the admin API', async () => {
  const admin = await newPerson(api, 'web-admin@test.madmoondeals.com', { role: 'admin', adminRole: 'owner' });
  emails.push(admin.email);
  // Even an admin's own customer-style session in a cookie: the dashboard needs its own token.
  const signIn = await fromSite('POST', '/auth/login', { email: admin.email, password: PASSWORD });
  const token = tokenIn(signIn.setCookie);
  if (token) assert.equal((await fromSite('GET', '/admin/me', undefined, token)).status, 401);
  assert.equal((await fromSite('GET', '/admin/stats', undefined, token ?? 'x')).status, 401);
});

test('W1.3 a change signed in by cookie only from the website itself', async () => {
  const signIn = await fromSite('POST', '/auth/login', { email: emails[1], password: 'another-long-one' });
  const token = tokenIn(signIn.setCookie)!;
  const change = (headers: Record<string, string>, body = JSON.stringify({ name: 'Forged' })) =>
    api.raw('/me', { method: 'PATCH', headers: { Cookie: `${SESSION_COOKIE}=${token}`, 'Content-Type': 'application/json', ...headers }, body });

  // Another site's page, a look-alike, no origin at all, or the right origin without the header.
  for (const [what, headers] of [
    ['another site', { Origin: 'https://evil.example', 'X-Requested-With': 'madmoon-web' }],
    ['a look-alike', { Origin: 'https://madmoondeals.example.evil.com', 'X-Requested-With': 'madmoon-web' }],
    ['no origin', { 'X-Requested-With': 'madmoon-web' }],
    ['no header', { Origin: WEB_ORIGIN }],
    ['the wrong header', { Origin: WEB_ORIGIN, 'X-Requested-With': 'XMLHttpRequest' }],
  ] as const) {
    const r = await change(headers);
    assert.equal(r.status, 403, what);
    assert.equal(((await r.json()) as { error: { code: string } }).error.code, 'FORBIDDEN', what);
  }
  // A plain HTML form on another site (no preflight, no custom header).
  const form = await api.raw('/me', {
    method: 'PATCH',
    headers: { Cookie: `${SESSION_COOKIE}=${token}`, Origin: 'https://evil.example', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'name=Forged',
  });
  assert.equal(form.status, 403);
  assert.notEqual((await prisma.user.findUniqueOrThrow({ where: { email: emails[1] } })).name, 'Forged');

  // The website itself: allowed.
  const ours = await change({ Origin: WEB_ORIGIN, 'X-Requested-With': 'madmoon-web' }, JSON.stringify({ name: 'Omar Web' }));
  assert.equal(ours.status, 200);

  // Reading with the cookie needs nothing more; the phone's token needs no origin.
  assert.equal((await api.raw('/me', { headers: { Cookie: `${SESSION_COOKIE}=${token}` } })).status, 200);
  const phone = await newPerson(api, 'web-phone@test.madmoondeals.com');
  emails.push(phone.email);
  assert.equal((await api.call('PATCH', '/me', phone, { name: 'Phone Person' })).status, 200);
  // Signing in with no cookie yet is not a cookie change: the phone's log-in still works.
  assert.equal((await api.call('POST', '/auth/login', null, { email: phone.email, password: PASSWORD })).status, 200);
});

test('deleting the account from the website clears the cookie', async () => {
  const signIn = await fromSite('POST', '/auth/login', { email: emails[2], password: 'longenough' });
  const token = tokenIn(signIn.setCookie)!;
  const r = await fromSite('DELETE', '/me', undefined, token);
  assert.equal(r.status, 204);
  assert.match(r.setCookie, /__Host-madmoon_session=;/);
  assert.equal((await fromSite('GET', '/me', undefined, token)).status, 401);
});
