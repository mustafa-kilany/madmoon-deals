import { prisma } from '../../db';
import { daily, defineJob } from '../../lib/jobs';
import { logger } from '../../lib/logger';
import { checkAccount } from './checker';
import { learnBehaviour } from './learner';
import { behaviourSignals } from './signals';

// When the suspicious-account checker runs (BACKEND_PLAN B5.3, docs/ACCOUNT-RISK.md):
// after sign-up and log-in (shared phones), each new listing, offer, refused proof and declined card, a
// report or a block against the account, and nightly (when the behaviour model learns again too). It only ever adds flags to the admin queue.

/** Checks the account shortly after the request (several events at once → one check). */
export function queueRiskCheck(userId: string | null | undefined) {
  if (userId) riskCheck.soon({ userId }, `risk:${userId}`);
}
const riskCheck = defineJob('riskCheck', async ({ userId }: { userId: string }) => {
  // The account may have been deleted since.
  if (await prisma.user.count({ where: { id: userId } })) await checkAccount(userId);
});

const DAY = 86_400_000;

/**
 * Nightly: every account that signed in, sold, or was reported or blocked in the last 2 days, and whoever's
 * last 30 days show something (an auction left unpaid, a sale that fell through: nobody did anything just then).
 */
export async function checkRecentAccounts(now = new Date()) {
  const since = new Date(now.getTime() - 2 * DAY);
  const active = new Map((await learnBehaviour(now)).map(b => [b.userId, b]));
  const [sessions, listings, reported, blocked] = await Promise.all([
    prisma.session.findMany({ where: { createdAt: { gte: since } }, distinct: ['userId'], select: { userId: true } }),
    prisma.listing.findMany({ where: { createdAt: { gte: since }, sellerUserId: { not: null } }, distinct: ['sellerUserId'], select: { sellerUserId: true } }),
    prisma.report.findMany({ where: { createdAt: { gte: since } }, select: { targetType: true, targetId: true } }),
    prisma.block.findMany({ where: { createdAt: { gte: since } }, distinct: ['blockedId'], select: { blockedId: true } }),
  ]);
  const reportedListings = reported.filter(r => r.targetType === 'listing').map(r => r.targetId);
  const sellers = await prisma.listing.findMany({
    where: { id: { in: reportedListings }, sellerUserId: { not: null } },
    select: { sellerUserId: true },
  });
  const ids = new Set([
    ...sessions.map(s => s.userId),
    ...listings.map(l => l.sellerUserId!),
    ...reported.filter(r => r.targetType === 'user').map(r => r.targetId),
    ...sellers.map(s => s.sellerUserId!),
    ...blocked.map(b => b.blockedId),
    ...[...active.values()].filter(b => behaviourSignals(b).length).map(b => b.userId),
  ]);
  let flagged = 0;
  for (const id of ids) {
    // A reported id may not be an account (any more).
    if (!(await prisma.user.count({ where: { id } }))) continue;
    if (await checkAccount(id, undefined, active.get(id))) flagged++;
  }
  return { checked: ids.size, flagged, learnedFrom: active.size };
}

export function scheduleNightlyRiskCheck() {
  daily('nightly risk check', 3, async () => logger.info({ result: await checkRecentAccounts() }, 'Nightly risk check'));
}
