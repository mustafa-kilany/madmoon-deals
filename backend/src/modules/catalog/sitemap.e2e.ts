// W1.6 (web-app/PLAN.md): GET /v1/sitemap/listings, the light list the website's sitemap is built
// from. Only what a visitor can find by browsing, every one of it, page after page to the end.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { prisma } from '../../db';
import { cleanUp, newListing, newPerson, startApi } from '../../lib/testkit';

const api = startApi();
const EMAILS = ['sitemap.seller@example.com', 'sitemap.suspended@example.com'];
const HOUR = 3_600_000;
const SHOWN = ['sitemap-a', 'sitemap-b', 'sitemap-c', 'sitemap-auction-open'];
const LEFT_OUT = ['sitemap-withdrawn', 'sitemap-reserved', 'sitemap-sold', 'sitemap-auction-ended', 'sitemap-reported', 'sitemap-suspended'];
const BULK = 'sitemap-bulk-';

type Page = { items: { id: string; updatedAt: string }[]; nextCursor: string | null };

/** Every page, following nextCursor to the end. */
async function allPages(limit?: number) {
  const pages: Page[] = [];
  let cursor: string | null = null;
  do {
    const params = new URLSearchParams({ ...(limit && { limit: String(limit) }), ...(cursor && { cursor }) });
    const r = await api.raw(`/sitemap/listings?${params}`);
    assert.equal(r.status, 200);
    const page = (await r.json()) as Page;
    pages.push(page);
    cursor = page.nextCursor;
  } while (cursor && pages.length < 1000);
  return pages;
}

before(async () => {
  await api.ready;
  await cleanUp([...SHOWN, ...LEFT_OUT], EMAILS);
  await prisma.listing.deleteMany({ where: { id: { startsWith: BULK } } });
  const seller = await newPerson(api, EMAILS[0]!);
  const suspended = await newPerson(api, EMAILS[1]!);
  for (const id of ['sitemap-a', 'sitemap-b', 'sitemap-c']) await newListing(seller.id, id);
  await newListing(seller.id, 'sitemap-auction-open', { saleType: 'auction', auctionEndsAt: new Date(Date.now() + 24 * HOUR), incrementFils: 1000 });
  await newListing(seller.id, 'sitemap-withdrawn', { status: 'withdrawn' });
  await newListing(seller.id, 'sitemap-reserved', { status: 'reserved' });
  await newListing(seller.id, 'sitemap-sold', { status: 'sold' });
  await newListing(seller.id, 'sitemap-auction-ended', { saleType: 'auction', auctionEndsAt: new Date(Date.now() - HOUR), incrementFils: 1000 });
  await newListing(seller.id, 'sitemap-reported', { reportHidden: true });
  await newListing(suspended.id, 'sitemap-suspended');
  await prisma.user.update({ where: { id: suspended.id }, data: { suspended: true } });
});
after(async () => {
  await prisma.listing.deleteMany({ where: { id: { startsWith: BULK } } });
  await cleanUp([...SHOWN, ...LEFT_OUT], EMAILS);
  api.close();
  await prisma.$disconnect();
});

test('every listing a visitor can browse is in, and nothing else', async () => {
  const pages = await allPages(2);
  const ids = pages.flatMap(p => p.items.map(i => i.id));
  for (const id of SHOWN) assert.ok(ids.includes(id), `${id} is missing`);
  for (const id of LEFT_OUT) assert.ok(!ids.includes(id), `${id} should be left out`);

  // The pages chain to the end: no page too big, nothing twice, the last one says so.
  assert.ok(pages.every(p => p.items.length <= 2));
  assert.equal(new Set(ids).size, ids.length, 'an id came twice');
  assert.equal(pages.at(-1)!.nextCursor, null);

  // Each entry is the id and when it last changed, and nothing more.
  const a = pages.flatMap(p => p.items).find(i => i.id === 'sitemap-a')!;
  assert.deepEqual(Object.keys(a).sort(), ['id', 'updatedAt']);
  const row = await prisma.listing.findUniqueOrThrow({ where: { id: 'sitemap-a' } });
  assert.equal(a.updatedAt, row.updatedAt.toISOString());
});

test('public, cached for ten minutes, and a page holds at most 5 000', async () => {
  const r = await api.raw('/sitemap/listings');
  assert.equal(r.headers.get('cache-control'), 'public, max-age=600');

  await prisma.listing.createMany({
    data: Array.from({ length: 5_001 }, (_, n) => ({
      id: `${BULK}${String(n).padStart(4, '0')}`,
      category: 'furniture',
      type: 'sofas',
      titleAr: 'كنبة',
      titleEn: 'Sofa',
      priceFils: 90_000,
      imageUrls: ['https://images.example.com/sofa.jpg'],
      condition: 'good' as const,
      locationId: 'zarqa',
      description: 'A corner sofa with washable covers, no tears or stains, easy to take apart.',
    })),
  });
  const pages = await allPages();
  assert.ok(pages.length >= 2, 'more than 5 000 listings take two pages');
  assert.equal(pages[0]!.items.length, 5_000);
  assert.ok(pages.flatMap(p => p.items).filter(i => i.id.startsWith(BULK)).length === 5_001);

  for (const limit of ['0', '5001', 'many']) assert.equal((await api.raw(`/sitemap/listings?limit=${limit}`)).status, 422, limit);
});
