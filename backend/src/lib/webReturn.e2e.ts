// W1.5 (web-app/PLAN.md, SECURITY_PLAN S12.5): the bank's card check and Sanad send a person who
// started on the website back to the website, to a page the server builds itself. Nothing a visitor
// sends can make it go anywhere else.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

const WEB_ORIGIN = 'https://madmoondeals.example';
process.env.WEB_ORIGIN = WEB_ORIGIN; // before the app reads its settings

const { prisma } = await import('../db');
const { PASSWORD, DELIVERY, cleanUp, newListing, newPerson, startApi } = await import('./testkit');
const { SESSION_COOKIE } = await import('../modules/auth/webSession');

const api = startApi();
const EMAILS = ['webreturn.seller@example.com', 'webreturn.buyer@example.com', 'webreturn.phone@example.com'];
const LISTINGS = ['webreturn-one', 'webreturn-two'];
let cookie = '';

/** A call from the website's page: its Origin, the forgery header and its cookie. */
async function fromSite(method: string, path: string, body?: unknown) {
  const r = await api.raw(path, {
    method,
    headers: { Origin: WEB_ORIGIN, 'X-Requested-With': 'madmoon-web', Cookie: cookie, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: (await r.json()) as any };
}

/** Where an address sends the browser (not followed). */
async function redirectOf(url: string) {
  const r = await fetch(url, { redirect: 'manual' });
  await r.arrayBuffer();
  return { status: r.status, location: r.headers.get('location') ?? '' };
}

before(async () => {
  await api.ready;
  await cleanUp(LISTINGS, EMAILS);
  const seller = await newPerson(api, EMAILS[0]!);
  const buyer = await newPerson(api, EMAILS[1]!);
  for (const id of LISTINGS) await newListing(seller.id, id);
  const signIn = await api.raw('/auth/login', {
    method: 'POST',
    headers: { Origin: WEB_ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: buyer.email, password: PASSWORD }),
  });
  cookie = `${SESSION_COOKIE}=${new RegExp(`${SESSION_COOKIE}=([^;]+)`).exec(signIn.headers.get('set-cookie') ?? '')![1]}`;
});
after(async () => {
  await cleanUp(LISTINGS, EMAILS);
  api.close();
  await prisma.$disconnect();
});

test('paid on the website: the bank sends the buyer back to the order’s page on the website', async () => {
  const order = (await fromSite('POST', '/orders', { listingId: LISTINGS[0], delivery: DELIVERY })).body;
  const paying = await fromSite('POST', `/orders/${order.id}/pay`, { cardToken: 'mock_visa_3155', lang: 'en' });
  assert.equal(paying.status, 200);
  assert.ok(paying.body.paymentUrl);

  // The pretend bank's Approve button → our website callback → the website.
  const bank = await redirectOf(`${paying.body.paymentUrl}/answer?approved=1`);
  assert.equal(bank.status, 303);
  assert.match(bank.location, /\/v1\/payments\/callback\/web-en\?ref=/);
  const back = await redirectOf(bank.location);
  assert.equal(back.status, 303);
  assert.equal(back.location, `${WEB_ORIGIN}/en/orders/${order.id}?payment=paid`);
  assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'escrow_held');
});

test('the phone’s payments still end on the "go back to the app" page', async () => {
  const phone = await newPerson(api, EMAILS[2]!);
  const order = (await api.call('POST', '/orders', phone, { listingId: LISTINGS[1], delivery: DELIVERY })).body;
  const paying = await api.call('POST', `/orders/${order.id}/pay`, phone, { cardToken: 'mock_visa_3155', lang: 'en' });
  const bank = await redirectOf(`${paying.body.paymentUrl}/answer?approved=1`);
  assert.match(bank.location, /\/v1\/payments\/callback\?ref=/);
  const page = await fetch(bank.location);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Payment done/);
});

test('no one can point the way back somewhere else', async () => {
  for (const site of ['web-fr', 'web', 'https:%2F%2Fevil.example', 'evil.example'])
    assert.equal((await fetch(`${api.url()}/payments/callback/${site}?ref=x`, { redirect: 'manual' })).status, 404, site);
  // An unknown payment still lands on the website's own orders page.
  const unknown = await redirectOf(`${api.url()}/payments/callback/web-ar?ref=nope`);
  assert.equal(unknown.location, `${WEB_ORIGIN}/ar/orders?payment=unknown`);
});

test('Sanad started on the website: back to the website’s ID page', async () => {
  const start = await fromSite('POST', '/me/id-verification/sanad', { consent: true, lang: 'ar' });
  assert.equal(start.status, 200);
  const state = new URL(start.body.redirectUrl).searchParams.get('state')!;
  assert.match(state, /\.web-ar$/);

  // Someone changing the language marker breaks the state: the check isn't found, nothing is verified.
  const changed = new URL(start.body.redirectUrl);
  changed.searchParams.set('state', state.replace(/web-ar$/, 'web-en'));
  const tampered = await redirectOf(changed.toString());
  assert.equal(tampered.location, `${WEB_ORIGIN}/en/account/id?sanad=expired`);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { email: EMAILS[1] } })).verified, false);

  const back = await redirectOf(start.body.redirectUrl);
  assert.equal(back.status, 303);
  assert.equal(back.location, `${WEB_ORIGIN}/ar/account/id?sanad=verified`);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { email: EMAILS[1] } })).verified, true);
});
