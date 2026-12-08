// Development data: the app's mock catalog (frontend/src/services/mock) as real rows,
// so every browsing screen shows the same listings as in mock mode, with the
// same ids. Run by `npm run db:seed`; running it again resets them (auction end
// times move to "now + the demo minutes", and each auction's bids are placed again).
// A demo auction someone has already won and ordered is left as it is: its
// listing, bids and winner stay, so the order still points at what was bought.

import { createRequire } from 'node:module';
import path from 'node:path';
import type { Item } from '@/lib/types';
import { prisma } from '../src/db';
import { hashPassword } from '../src/modules/auth/password';
import { searchTextFor } from '../src/modules/catalog/searchText';
import { acceptedTerms } from './seed-terms';

// The mock bundles its certificate photos with require('….jpg'), which only the
// app's bundler understands. Here each photo is just its file name.
const require = createRequire(import.meta.url);
require.extensions['.jpg'] = (module: NodeJS.Module, filename: string) => {
  module.exports = filename;
};
const { buildItems } = await import('@/services/mock/catalog');
const { buildRefurbishedItems } = await import('@/services/mock/refurbished');

/** Files from assets/images/certificates, served at /static/certificates (development). */
const certificateUrl = (image: unknown) =>
  `/static/certificates/${path.basename(String(image))}`;

const listingFields = (item: Item) => ({
  category: item.category,
  type: item.type,
  titleAr: item.title.ar,
  titleEn: item.title.en,
  priceFils: item.priceFils,
  imageUrls: item.imageUrls ?? [item.imageUrl],
  condition: item.condition,
  description: item.description,
  status: item.status,
  brand: item.brand ?? null,
  model: item.model ?? null,
  locationId: item.location.id,
  saleType: item.saleType,
  auctionEndsAt: item.auction ? new Date(item.auction.endsAt) : null,
  incrementFils: item.auction?.incrementFils ?? null,
  bidCount: item.auction?.bidCount ?? 0,
  views: item.views,
  searchText: searchTextFor({
    category: item.category,
    type: item.type,
    titleAr: item.title.ar,
    titleEn: item.title.en,
    brand: item.brand,
    model: item.model,
  }),
  // The mock marks each listing; keep that, so browsing matches mock mode exactly.
  sellerVerified: item.verified,
});

const DEMO_PICKUP = { pickupPhone: '0795550123', pickupAddress: 'Building 7, ground floor (demo address)' };

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * When a demo auction was listed: as if the seller chose 1, 3 or 7 days (the app's choices), the
 * shortest that leaves at least two hours of bidding behind it. Fixed-price listings keep "now",
 * so their order is unchanged.
 */
const auctionListedAt = (endsAt: number, now: number) => {
  const length = [DAY_MS, 3 * DAY_MS, 7 * DAY_MS].find(days => days >= endsAt - now + 2 * HOUR_MS) ?? 7 * DAY_MS;
  return new Date(endsAt - length);
};

/** The listings as the app's mock builds them at `now` (also the tests' reference). */
export const demoItems = (now: number) => [...buildItems(now), ...buildRefurbishedItems()];

export async function seedListings(now = Date.now()) {
  const items = buildItems(now);
  const refurbished = buildRefurbishedItems();

  // Demo sellers: one account per mock seller; verified when most of their listings say so.
  const passwordHash = await hashPassword('madmoon1234');
  const sellers = new Map<string, { name: string; verified: number; total: number }>();
  for (const item of items) {
    const seller = sellers.get(item.sellerId) ?? { name: item.seller.en, verified: 0, total: 0 };
    seller.total++;
    if (item.verified) seller.verified++;
    sellers.set(item.sellerId, seller);
  }
  for (const [id, seller] of sellers) {
    const data = { name: seller.name, verified: seller.verified * 2 >= seller.total, ...acceptedTerms() };
    await prisma.user.upsert({
      where: { id },
      update: data,
      create: {
        id,
        ...data,
        email: `${id.replace(/^user-/, '')}@demo.madmoondeals.com`,
        passwordHash,
        method: 'email',
      },
    });
  }

  // Demo auctions already won and ordered: kept as they are (see the top).
  const ordered = new Set(
    (
      await prisma.order.findMany({
        where: { listingId: { in: items.filter(item => item.auction).map(item => item.id) } },
        select: { listingId: true },
      })
    ).map(order => order.listingId),
  );

  for (const item of items) {
    if (ordered.has(item.id)) continue;
    // A made-up pickup (B14.5), as the app's courier demo shows (frontend/src/services/courier/mock.ts).
    const fields = {
      ...listingFields(item),
      sellerUserId: item.sellerId,
      ...DEMO_PICKUP,
      ...(item.auction && { createdAt: auctionListedAt(item.auction.endsAt, now) }),
    };
    const listing = await prisma.listing.upsert({
      where: { id: item.id },
      update: fields,
      create: { id: item.id, ...fields },
    });
    const cert = item.testCertificate;
    if (cert && !listing.testCertificateId) {
      const photoUrl = certificateUrl(cert.image);
      const certificate = await prisma.testCertificate.create({
        data: {
          userId: item.sellerId,
          status: 'passed',
          problems: [],
          category: item.category,
          type: item.type,
          brand: item.brand ?? '',
          model: item.model,
          shopName: cert.shopName,
          testedAt: new Date(cert.testedAt),
          specs: cert.specs,
          photoUrl,
          blurredUrl: photoUrl,
          ocrProvider: 'seed',
          ocrText: '',
          stampChecked: true,
        },
      });
      await prisma.listing.update({
        where: { id: item.id },
        data: { testCertificateId: certificate.id },
      });
    }
  }

  await seedAuctionBids(items.filter(item => !ordered.has(item.id)));

  for (const item of refurbished) {
    const storePickup = { pickupPhone: DEMO_PICKUP.pickupPhone, pickupCityId: item.location.id, pickupAddress: `${item.seller.en} warehouse (demo address)` };
    await prisma.store.upsert({
      where: { id: item.sellerId },
      update: storePickup,
      create: { id: item.sellerId, nameEn: item.seller.en, nameAr: item.seller.ar, ...storePickup },
    });
    const fields = {
      ...listingFields(item),
      storeId: item.sellerId,
      sku: item.id.replace(`refurb-${item.sellerId}-`, ''),
      warrantyMonths: item.refurbished!.warrantyMonths,
    };
    await prisma.listing.upsert({
      where: { id: item.id },
      update: fields,
      create: { id: item.id, ...fields },
    });
  }

  console.log(
    `${items.length} listings from ${sellers.size} demo sellers, ` +
      `${refurbished.length} refurbished listings from ${new Set(refurbished.map(i => i.sellerId)).size} stores`,
  );
}

/**
 * Each demo auction's bid count as real bids (B6.3), so "6 bids" never sits over "No bids placed yet".
 * As placeBid() leaves them: the demo sellers other than the auction's own seller take turns (never
 * the demo buyer, the courier or the admin), each bid one increment above the last, the last one
 * equal to the listing's price (its current bid), spread evenly from the listing's creation (hours
 * or days ago, auctionListedAt) to now, oldest lowest. The listing's price and bid count stay as the
 * mock has them, so browsing still matches mock mode.
 */
export async function seedAuctionBids(items: Item[]) {
  const bidders = [...new Set(items.map(item => item.sellerId))].sort();
  for (const item of items) {
    if (item.saleType !== 'auction' || !item.auction) continue;
    const { bidCount, incrementFils } = item.auction;
    const listing = await prisma.listing.findUniqueOrThrow({ where: { id: item.id }, select: { createdAt: true } });
    const others = bidders.filter(id => id !== item.sellerId);
    const created = listing.createdAt.getTime();
    // Every bid strictly after the listing was created and before now, each at its own moment.
    const span = Date.now() - created;
    const start = bidders.indexOf(item.sellerId) + 1;
    await prisma.$transaction([
      prisma.bid.deleteMany({ where: { listingId: item.id } }),
      prisma.bid.createMany({
        data: Array.from({ length: bidCount }, (_, i) => ({
          listingId: item.id,
          bidderId: others[(start + i) % others.length],
          amountFils: item.priceFils - (bidCount - 1 - i) * incrementFils,
          createdAt: new Date(created + Math.floor(((i + 1) * span) / (bidCount + 1))),
        })),
      }),
      prisma.listing.update({
        where: { id: item.id },
        data: { priceFils: item.priceFils, bidCount, auctionWinnerId: null, auctionClosedAt: null, auctionOriginalEndsAt: null },
      }),
    ]);
  }
}
