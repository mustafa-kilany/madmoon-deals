// What an account did in the last 30 days, as numbers only (docs/ACCOUNT-RISK.md → Behaviour checker).
// Counts, dates and prices: never chat text, names, emails, phone numbers or places.

import { prisma } from '../../db';
import { UNPAID_WIN_MS } from '../selling/service';

const DAY = 86_400_000;
export const WINDOW_DAYS = 30;
/** A model's usual price needs this many different sellers. */
const MIN_PRICED = 5;

export type Behaviour = {
  userId: string;
  ageDays: number;
  /** Finished sales and purchases, ever: what someone trusted looks like. */
  deals: number;
  /** Listed, sold or sent a proof in the window / wrote, bid or ordered in it. */
  sells: boolean;
  buys: boolean;
  /** The most listings in one day. */
  listingsDay: number;
  /** The cheapest device against the usual price of the same model: 0.6 = 60% below. */
  priceBelow: number;
  /** The most sellers written to for the first time in one day. */
  newPeopleDay: number;
  offersDropped: number;
  unpaidWins: number;
  salesPaid: number;
  salesFailed: number;
  proofsRefused: number;
  sharedPhones: number;
  sharedSerials: number;
  reporters: number;
  blockers: number;
  /** The most declined cards in one day. */
  cardsRefused: number;
};

/**
 * Only these are compared on price: two phones of one model are alike, two cars of one model are not.
 * Its own list, not the types that need proof (requiresTestCertificate): a console needs none since
 * 2026-12-31, and one far too cheap is all the more worth a look.
 */
const DEVICES = [
  ...['phones', 'tablets', 'smartwatches'].map(type => `mobiles/${type}`),
  ...['laptops', 'gaming', 'tvs', 'cameras', 'audio'].map(type => `electronics/${type}`),
];

/** These accounts, or with `null` every account that did something in the window. Staff are never looked at. */
export async function readBehaviour(ids: string[] | null, now = new Date()): Promise<Behaviour[]> {
  const everyone = ids === null;
  const only = ids ?? [];
  const since = new Date(now.getTime() - WINDOW_DAYS * DAY);
  const halfYear = new Date(now.getTime() - 180 * DAY);
  const late = new Date(now.getTime() - UNPAID_WIN_MS);
  const rows = await prisma.$queryRaw<Behaviour[]>`
    WITH who AS (
      SELECT "id", "createdAt" FROM "User" WHERE "role" IS NULL AND (${everyone} OR "id" = ANY(${only}))
    ),
    listed AS (
      SELECT "id", max(n) AS "most" FROM (
        SELECT who."id", count(*) AS n FROM who JOIN "Listing" l ON l."sellerUserId" = who."id"
        WHERE l."createdAt" >= ${since} AND l."createdAt" <= ${now} GROUP BY who."id", date_trunc('day', l."createdAt")
      ) d GROUP BY "id"
    ),
    -- Only the models these accounts are selling: a check of one account needn't price the whole catalogue.
    models AS (
      SELECT DISTINCT l."category", l."type", l."brand", l."model" FROM who JOIN "Listing" l ON l."sellerUserId" = who."id"
      WHERE l."saleType" = 'fixed' AND l."createdAt" >= ${since}
    ),
    asked AS (
      SELECT "category", "type", "brand", "model", coalesce("sellerUserId", "storeId") AS seller, avg("priceFils") AS price
      FROM models JOIN "Listing" USING ("category", "type", "brand", "model")
      WHERE "saleType" = 'fixed' AND "brand" IS NOT NULL AND "model" IS NOT NULL AND "status" <> 'withdrawn'
        AND "createdAt" >= ${halfYear} AND "category" || '/' || "type" = ANY(${DEVICES})
      GROUP BY 1, 2, 3, 4, 5
    ),
    usual AS (
      SELECT "category", "type", "brand", "model", percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS price
      FROM asked GROUP BY 1, 2, 3, 4 HAVING count(*) >= ${MIN_PRICED}
    ),
    cheap AS (
      SELECT who."id", max(1 - l."priceFils" / u.price) AS below FROM who
      JOIN "Listing" l ON l."sellerUserId" = who."id" AND l."saleType" = 'fixed' AND l."createdAt" >= ${since}
      JOIN usual u USING ("category", "type", "brand", "model")
      GROUP BY who."id"
    ),
    wrote AS (
      SELECT "id", max(n) AS "most" FROM (
        SELECT who."id", count(DISTINCT l."sellerUserId") AS n FROM who
        JOIN "Chat" c ON c."buyerId" = who."id" JOIN "Listing" l ON l."id" = c."listingId"
        WHERE c."createdAt" >= ${since} GROUP BY who."id", date_trunc('day', c."createdAt")
      ) d GROUP BY "id"
    ),
    -- Accepted two days ago, still for sale, and never paid for.
    dropped AS (
      SELECT who."id", count(*) AS n FROM who
      JOIN "Offer" f ON f."buyerId" = who."id" JOIN "Listing" l ON l."id" = f."listingId"
      WHERE f."status" = 'accepted' AND f."updatedAt" BETWEEN ${since} AND ${late}
        AND l."status" = 'active' AND NOT l."reportHidden"
        AND NOT EXISTS (SELECT 1 FROM "Order" o WHERE o."offerId" = f."id" AND o."paidAt" IS NOT NULL)
      GROUP BY who."id"
    ),
    unpaid AS (
      SELECT who."id", count(*) AS n FROM who JOIN "Listing" l ON l."auctionWinnerId" = who."id"
      WHERE l."auctionClosedAt" BETWEEN ${since} AND ${late} AND NOT l."reportHidden"
        AND NOT EXISTS (SELECT 1 FROM "Order" o WHERE o."listingId" = l."id" AND o."buyerId" = who."id" AND o."paidAt" IS NOT NULL)
      GROUP BY who."id"
    ),
    -- Failed by the seller: not there, not the item, not as described. Not a buyer who changed their mind.
    sold AS (
      SELECT who."id", count(*) AS paid, count(*) FILTER (WHERE
        coalesce(o."failedStage" = 'pickup' AND o."failedReason" IN ('seller_unavailable', 'seller_refused', 'item_not_as_listed', 'item_damaged'), false)
        OR coalesce(o."failedReason" IN ('buyer_refused_defect', 'buyer_refused_not_as_described', 'buyer_refused_wrong_item'), false)
        OR coalesce(o."itemIssueReason" IN ('defect', 'not_as_described', 'wrong_item', 'missing_parts'), false)
        OR coalesce(o."cancelReason" = 'seller_unresponsive', false)) AS failed
      FROM who JOIN "Order" o ON o."sellerUserId" = who."id" WHERE o."paidAt" >= ${since} GROUP BY who."id"
    ),
    -- Another device or another listing's photo. A blurry photo isn't a sign of anything, and the same photo sent again counts once.
    proofs AS (
      SELECT who."id", count(*) AS n,
        count(DISTINCT coalesce(t."imageHash", t."id")) FILTER (WHERE t."problems" && ARRAY['already_used', 'device_mismatch', 'admin_rejected']) AS refused
      FROM who JOIN "TestCertificate" t ON t."userId" = who."id" WHERE t."createdAt" >= ${since} GROUP BY who."id"
    ),
    -- The same IMEI as an earlier account's, unless that account sold the device here: then it changed hands.
    serials AS (
      SELECT who."id", count(DISTINCT t."serialHashes") AS n FROM who
      JOIN "TestCertificate" t ON t."userId" = who."id" AND t."createdAt" >= ${since}
      JOIN "TestCertificate" e ON e."serialHashes" && t."serialHashes" AND e."userId" <> t."userId" AND e."createdAt" < t."createdAt"
      WHERE NOT EXISTS (SELECT 1 FROM "Listing" l WHERE l."testCertificateId" = e."id" AND l."status" = 'sold')
      GROUP BY who."id"
    ),
    phones AS (
      SELECT who."id", count(DISTINCT other."userId") AS n FROM who
      JOIN "Session" mine ON mine."userId" = who."id"
      JOIN "Session" other ON other."deviceId" = mine."deviceId" AND other."userId" <> who."id"
      GROUP BY who."id"
    ),
    told AS (
      SELECT "id", count(DISTINCT "reporterId") AS n FROM (
        SELECT who."id", r."reporterId" FROM who JOIN "Report" r ON r."targetType" = 'user' AND r."targetId" = who."id"
        WHERE r."createdAt" >= ${since} AND coalesce(r."resolution", '') NOT IN ('kept', 'dismissed')
        UNION
        SELECT who."id", r."reporterId" FROM who JOIN "Listing" l ON l."sellerUserId" = who."id"
        JOIN "Report" r ON r."targetType" = 'listing' AND r."targetId" = l."id"
        WHERE r."createdAt" >= ${since} AND coalesce(r."resolution", '') NOT IN ('kept', 'dismissed')
      ) x GROUP BY "id"
    ),
    blocked AS (
      SELECT who."id", count(*) AS n FROM who JOIN "Block" b ON b."blockedId" = who."id" WHERE b."createdAt" >= ${since} GROUP BY who."id"
    ),
    cards AS (
      SELECT "id", max(n) AS "most" FROM (
        SELECT who."id", count(*) AS n FROM who JOIN "Order" o ON o."buyerId" = who."id" JOIN "Payment" p ON p."orderId" = o."id"
        WHERE p."status" = 'failed' AND p."createdAt" >= ${since} GROUP BY who."id", date_trunc('day', p."createdAt")
      ) d GROUP BY "id"
    ),
    history AS (
      SELECT who."id", count(*) FILTER (WHERE o."status" = 'completed') AS deals,
        bool_or(o."buyerId" = who."id" AND o."createdAt" >= ${since}) AS bought
      FROM who JOIN "Order" o ON o."buyerId" = who."id" OR o."sellerUserId" = who."id" GROUP BY who."id"
    ),
    bidders AS (SELECT DISTINCT "bidderId" AS "id" FROM "Bid" WHERE "createdAt" >= ${since} AND (${everyone} OR "bidderId" = ANY(${only}))),
    seen AS (
      SELECT who."id" AS "userId",
        greatest(0, extract(epoch FROM ${now}::timestamp - who."createdAt") / 86400)::float8 AS "ageDays",
        coalesce(history.deals, 0)::int AS "deals",
        (listed."id" IS NOT NULL OR sold."id" IS NOT NULL OR proofs."id" IS NOT NULL) AS "sells",
        (wrote."id" IS NOT NULL OR bidders."id" IS NOT NULL OR coalesce(history.bought, false)) AS "buys",
        coalesce(listed."most", 0)::int AS "listingsDay",
        greatest(0, coalesce(cheap.below, 0))::float8 AS "priceBelow",
        coalesce(wrote."most", 0)::int AS "newPeopleDay",
        coalesce(dropped.n, 0)::int AS "offersDropped",
        coalesce(unpaid.n, 0)::int AS "unpaidWins",
        coalesce(sold.paid, 0)::int AS "salesPaid",
        coalesce(sold.failed, 0)::int AS "salesFailed",
        coalesce(proofs.refused, 0)::int AS "proofsRefused",
        coalesce(phones.n, 0)::int AS "sharedPhones",
        coalesce(serials.n, 0)::int AS "sharedSerials",
        coalesce(told.n, 0)::int AS "reporters",
        coalesce(blocked.n, 0)::int AS "blockers",
        coalesce(cards."most", 0)::int AS "cardsRefused"
      FROM who
      LEFT JOIN listed USING ("id") LEFT JOIN cheap USING ("id") LEFT JOIN wrote USING ("id") LEFT JOIN dropped USING ("id")
      LEFT JOIN unpaid USING ("id") LEFT JOIN sold USING ("id") LEFT JOIN proofs USING ("id") LEFT JOIN serials USING ("id")
      LEFT JOIN phones USING ("id") LEFT JOIN told USING ("id") LEFT JOIN blocked USING ("id") LEFT JOIN cards USING ("id")
      LEFT JOIN history USING ("id") LEFT JOIN bidders USING ("id")
    )
    SELECT * FROM seen WHERE NOT ${everyone} OR "sells" OR "buys"`;
  return rows;
}
