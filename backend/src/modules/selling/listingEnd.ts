import { prisma } from '../../db';
import type { Prisma } from '../../generated/prisma/client';
import { daily, defineJob } from '../../lib/jobs';
import { logger } from '../../lib/logger';
import { storage } from '../../lib/storage';
import { pushListingQuiet, pushListingRemoved } from '../notifications/notify';

// How a listing leaves (the owner, 2026-12-27):
// * sold: deleted as soon as the driver confirms the delivery. Its page is gone at once, its photos and words a
//   moment later. The row keeps the name and the price: the order and the money records need them.
// * quiet for two months: the seller is told a week before, then it is taken down.

const DAY = 86_400_000;
const BATCH = 500;

/** A listing's photos, their small copies and their upload records. Files first, so a failure can be tried again. */
export async function removeListingPhotos(imageUrls: string[]) {
  const uploads = await prisma.upload.findMany({ where: { url: { in: imageUrls } }, select: { id: true, url: true, thumbUrl: true } });
  for (const url of new Set([...imageUrls, ...uploads.flatMap(u => (u.thumbUrl ? [u.thumbUrl] : []))])) await storage.remove(url);
  await prisma.upload.deleteMany({ where: { id: { in: uploads.map(u => u.id) } } });
}

// ── Sold ──

const soldNotCleared = {
  status: 'sold',
  OR: [{ NOT: { imageUrls: { isEmpty: true } } }, { description: { not: '' } }, { testCertificate: { blurredUrl: { not: null } } }],
} satisfies Prisma.ListingWhereInput;

/**
 * Deletes what a sold listing showed. Staff may still have to judge an open report about it: then it waits for
 * their answer (the nightly run tries again). The proof photo's private original has its own limit (privacy/retention.ts).
 */
export async function clearSoldListing(id: string) {
  const listing = await prisma.listing.findFirst({
    where: { id, ...soldNotCleared },
    select: { sellerUserId: true, imageUrls: true, updatedAt: true, testCertificate: { select: { id: true, blurredUrl: true } } },
  });
  if (!listing || (await prisma.report.count({ where: { targetType: 'listing', targetId: id, resolvedAt: null } }))) return false;

  // A brand store's photos aren't uploads, and several of its listings may share one.
  if (listing.sellerUserId) await removeListingPhotos(listing.imageUrls);
  const proof = listing.testCertificate;
  if (proof?.blurredUrl) {
    await storage.remove(proof.blurredUrl);
    await prisma.testCertificate.update({ where: { id: proof.id }, data: { blurredUrl: null } });
  }
  await prisma.listing.update({
    where: { id },
    data: {
      description: '',
      imageUrls: [],
      searchText: '',
      pickupPhone: null,
      pickupAddress: null,
      pickupNotes: null,
      updatedAt: listing.updatedAt, // when it sold: the proof's 180 days are counted from it
    },
  });
  return true;
}

const clearSoldJob = defineJob('clearSoldListing', ({ listingId }: { listingId: string }) => clearSoldListing(listingId));
/** The driver just confirmed the delivery (courier/delivery.ts). */
export const queueClearSold = (listingId: string) => clearSoldJob.soon({ listingId }, `sold:${listingId}`);

/** Nightly (privacy/retention.ts): the ones that waited for staff, or whose job failed. */
export async function clearSoldListings() {
  const sold = await prisma.listing.findMany({ where: soldNotCleared, select: { id: true }, take: BATCH });
  let cleared = 0;
  for (const { id } of sold) if (await clearSoldListing(id)) cleared++;
  return cleared;
}

// ── Quiet for two months ──

export const QUIET_DAYS = { warn: 53, takeDown: 60 } as const;

/**
 * On sale, and nothing happened since then: the seller didn't change it or open it (that moves updatedAt,
 * catalog/listings.routes.ts), and nobody wrote, offered, bid or ordered. Buyers only looking doesn't count.
 * Not a brand store's stock (their imports decide), nor one hidden until staff look.
 */
const quietSince = (since: Date) =>
  ({
    status: 'active',
    sellerUserId: { not: null },
    reportHidden: false,
    updatedAt: { lt: since },
    OR: [{ auctionEndsAt: null }, { auctionEndsAt: { lt: since } }],
    chats: { none: { updatedAt: { gte: since } } },
    offers: { none: { updatedAt: { gte: since } } },
    orders: { none: { updatedAt: { gte: since } } },
  }) satisfies Prisma.ListingWhereInput;

const TAKE_DOWN = 'takeDownQuietListing';
const takeDownJob = defineJob(TAKE_DOWN, ({ listingId }: { listingId: string }) => takeDownIfQuiet(listingId));

/** A week after the warning: down, unless something happened meanwhile. */
export async function takeDownIfQuiet(id: string, now = Date.now()) {
  const { count } = await prisma.listing.updateMany({
    where: { id, ...quietSince(new Date(now - QUIET_DAYS.takeDown * DAY)) },
    data: { status: 'withdrawn' },
  });
  if (count) pushListingRemoved(id, 'quiet');
  return count > 0;
}

/** Tells the sellers whose listing has a week left. Each waiting take-down is a row in Job, so nobody is told twice. */
export async function warnQuietListings(now = Date.now()) {
  const waiting = await prisma.job.findMany({ where: { name: TAKE_DOWN, failedAt: null }, select: { args: true } });
  const quiet = await prisma.listing.findMany({
    where: {
      id: { notIn: waiting.map(job => (job.args as { listingId: string }).listingId) },
      ...quietSince(new Date(now - QUIET_DAYS.warn * DAY)),
    },
    select: { id: true },
    orderBy: { updatedAt: 'asc' },
    take: BATCH,
  });
  for (const { id } of quiet) {
    takeDownJob.soon({ listingId: id }, `quiet:${id}`, (QUIET_DAYS.takeDown - QUIET_DAYS.warn) * DAY);
    pushListingQuiet(id);
  }
  return quiet.length;
}

/** Every day at 11:00 Jordan time: the warning is a push, so not at night. */
export function scheduleQuietListings() {
  daily('quiet listings', 11, async () => logger.info({ warned: await warnQuietListings() }, 'Quiet listings'));
}
