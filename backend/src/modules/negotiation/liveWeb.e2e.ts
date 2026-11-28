// W1.4 (web-app/PLAN.md, SECURITY_PLAN S12.4): the live connections from the customer website. A
// browser can't send an Authorization header on a socket, so the account connection takes the
// website's cookie, but only from the website's own pages.
import assert from 'node:assert/strict';
import { after, afterEach, before, test as nodeTest } from 'node:test';
import { WebSocket } from 'ws';

const WEB_ORIGIN = 'https://madmoondeals.example';
process.env.WEB_ORIGIN = WEB_ORIGIN; // before the app reads its settings

const { app } = await import('../../app');
const { prisma } = await import('../../db');
const { PASSWORD, cleanUp, newListing, newPerson, startApi } = await import('../../lib/testkit');
const { SESSION_COOKIE } = await import('../auth/webSession');
const { attachLive } = await import('./live');

const api = startApi();
const EMAILS = ['liveweb.seller@example.com', 'liveweb.buyer@example.com'];
const LISTINGS = ['liveweb-chat', 'liveweb-auction'];
let live: ReturnType<typeof attachLive>;
let cookie = '';
let chatId = '';
let seller: Awaited<ReturnType<typeof newPerson>>;

const test = (name: string, run: () => Promise<void>) => nodeTest(name, { timeout: 20_000 }, run);
const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach(c => c()));
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
// api.url() already ends in /v1.
const ws = (path: string) => `${api.url().replace(/^http/, 'ws')}${path.replace(/^\/v1/, '')}`;

/** Opens a connection; its status code if refused, or what it hears once it's open. */
function connect(path: string, headers: Record<string, string>) {
  return new Promise<{ refused?: number; heard: Record<string, unknown>[]; socket?: WebSocket }>((resolve, reject) => {
    const socket = new WebSocket(ws(path), { headers });
    cleanups.push(() => socket.terminate());
    const heard: Record<string, unknown>[] = [];
    socket.on('message', data => {
      const message = JSON.parse(String(data));
      if (message.type !== 'alive') heard.push(message);
    });
    socket.once('open', () => resolve({ heard, socket }));
    socket.once('unexpected-response', (_req, res) => resolve({ refused: res.statusCode, heard }));
    socket.on('error', error => (socket.readyState === WebSocket.CONNECTING ? undefined : reject(error)));
  });
}

before(async () => {
  await api.ready;
  await cleanUp(LISTINGS, EMAILS);
  seller = await newPerson(api, EMAILS[0]!);
  const buyer = await newPerson(api, EMAILS[1]!);
  await newListing(seller.id, LISTINGS[0]!);
  await newListing(seller.id, LISTINGS[1]!, { saleType: 'auction', auctionEndsAt: new Date(Date.now() + 3_600_000), incrementFils: 1_000 });
  chatId = (await api.call('POST', `/listings/${LISTINGS[0]}/offers`, buyer, { amountFils: 50_000 })).body.chatId;
  // The buyer signs in on the website.
  const signIn = await api.raw('/auth/login', {
    method: 'POST',
    headers: { Origin: WEB_ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: buyer.email, password: PASSWORD }),
  });
  cookie = `${SESSION_COOKIE}=${new RegExp(`${SESSION_COOKIE}=([^;]+)`).exec(signIn.headers.get('set-cookie') ?? '')![1]}`;
  live = attachLive(api.server, app);
  while (!live.stats().listening) await sleep(5);
});
after(async () => {
  live.close();
  api.close();
  await cleanUp(LISTINGS, EMAILS);
  await prisma.$disconnect();
});

test('the website’s page opens the account connection with its cookie, and hears new messages', async () => {
  const opened = await connect('/v1/me/live', { Origin: WEB_ORIGIN, Cookie: cookie });
  assert.equal(opened.refused, undefined);
  assert.equal((await api.call('POST', `/chats/${chatId}/messages`, seller, { text: 'Still available' })).status, 201);
  const started = Date.now();
  while (!opened.heard.some(m => m.chatId === chatId)) {
    if (Date.now() - started > 5000) assert.fail(`heard only ${JSON.stringify(opened.heard)}`);
    await sleep(10);
  }
});

test('another site, or no origin, can’t use the cookie to listen in', async () => {
  assert.equal((await connect('/v1/me/live', { Origin: 'https://evil.example', Cookie: cookie })).refused, 403);
  assert.equal((await connect('/v1/me/live', { Origin: 'https://madmoondeals.example.evil.com', Cookie: cookie })).refused, 403);
  assert.equal((await connect('/v1/me/live', { Cookie: cookie })).refused, 401, 'the cookie counts only from the website');
});

test('a cookie whose session ended is refused', async () => {
  const other = await newPerson(api, 'liveweb.leaving@example.com');
  EMAILS.push(other.email);
  const signIn = await api.raw('/auth/login', {
    method: 'POST',
    headers: { Origin: WEB_ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: other.email, password: PASSWORD }),
  });
  const theirs = `${SESSION_COOKIE}=${new RegExp(`${SESSION_COOKIE}=([^;]+)`).exec(signIn.headers.get('set-cookie') ?? '')![1]}`;
  const out = await api.raw('/auth/logout', { method: 'POST', headers: { Origin: WEB_ORIGIN, 'X-Requested-With': 'madmoon-web', Cookie: theirs } });
  assert.equal(out.status, 204);
  assert.equal((await connect('/v1/me/live', { Origin: WEB_ORIGIN, Cookie: theirs })).refused, 401);
});

test('the website can watch an auction’s bids (public, no sign-in)', async () => {
  const watching = await connect(`/v1/listings/${LISTINGS[1]}/live`, { Origin: WEB_ORIGIN });
  assert.equal(watching.refused, undefined);
  assert.equal((await connect(`/v1/listings/${LISTINGS[1]}/live`, { Origin: 'https://evil.example' })).refused, 403);
});
