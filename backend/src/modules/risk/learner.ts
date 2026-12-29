// Keeps the behaviour model (model.ts) up to date and says when it counts. It learns every night; between
// nights an account is scored again as things happen, against last night's model.

import { prisma } from '../../db';
import type { Prisma } from '../../generated/prisma/client';
import { readBehaviour, type Behaviour } from './behaviour';
import { learn, rate, type Model, type Score } from './model';
import type { Signal } from './signals';

/** Fewer accounts than this say too little about what's normal. */
export const MIN_ACCOUNTS = 200;
/** Once there are enough, it only watches for this long before its points count. */
export const SILENT_DAYS = 14;
const UNUSUAL = 60;
/** Below FLAG_THRESHOLD on purpose: the AI alone never puts anyone in the queue. */
export const MAX_POINTS = 25;

const DAY = 86_400_000;
const ID = 'current';

/** Nightly: learns from everyone active, and scores them. Returns them, so the rules needn't count again. */
export async function learnBehaviour(now = new Date()): Promise<Behaviour[]> {
  const active = await readBehaviour(null, now);
  // Not from accounts an admin dealt with: a scammer mustn't teach it what's normal.
  const bad = await prisma.user.findMany({
    where: { id: { in: active.map(b => b.userId) }, OR: [{ suspended: true }, { riskFlags: { some: { status: 'actioned' } } }] },
    select: { id: true },
  });
  const badIds = new Set(bad.map(u => u.id));
  const good = active.filter(b => !badIds.has(b.userId));
  const model = learn(good);
  const before = await prisma.behaviourModel.findUnique({ where: { id: ID }, select: { readySince: true } });
  const readySince = good.length >= MIN_ACCOUNTS ? (before?.readySince ?? now) : null;
  const saved = { data: model as unknown as Prisma.InputJsonValue, accounts: good.length, trainedAt: now, readySince };
  const scores = active.map(b => ({ userId: b.userId, ...rate(model, b), updatedAt: now })).filter(s => s.score > 0);
  await prisma.$transaction([
    prisma.behaviourModel.upsert({ where: { id: ID }, create: { id: ID, ...saved }, update: saved }),
    // Only tonight's: nothing is kept about someone with nothing unusual, or who stopped using the app.
    prisma.behaviourScore.deleteMany(),
    prisma.behaviourScore.createMany({ data: scores, skipDuplicates: true }),
  ]);
  return active;
}

/** One account against last night's model, saved for the dashboard. Undefined before the first night. */
export async function scoreBehaviour(behaviour: Behaviour, now = new Date()): Promise<(Score & { counts: boolean }) | undefined> {
  const model = await prisma.behaviourModel.findUnique({ where: { id: ID } });
  if (!model) return undefined;
  const { userId } = behaviour;
  const result = rate(model.data as unknown as Model, behaviour);
  const data = { score: result.score, reasons: result.reasons as object[], updatedAt: now };
  if (result.score > 0) await prisma.behaviourScore.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  else await prisma.behaviourScore.deleteMany({ where: { userId } });
  return { ...result, counts: liveFrom(model.readySince) <= now.getTime() };
}

const liveFrom = (readySince: Date | null) => (readySince ? readySince.getTime() + SILENT_DAYS * DAY : Infinity);

/** What an unusual score adds to the rules' points: 10 at 60, 25 at 100. */
export function unusualSignal({ score, reasons }: Score): Signal[] {
  if (score < UNUSUAL) return [];
  const points = Math.round(10 + ((score - UNUSUAL) / (100 - UNUSUAL)) * (MAX_POINTS - 10));
  return [{ kind: 'unusual_behaviour', points, details: { score, reasons } }];
}

/** For the dashboard: learning (too few accounts) → watching (silent) → on. */
export async function behaviourState(now = new Date()) {
  const model = await prisma.behaviourModel.findUnique({ where: { id: ID }, select: { accounts: true, trainedAt: true, readySince: true } });
  const from = liveFrom(model?.readySince ?? null);
  return {
    state: !model?.readySince ? ('learning' as const) : from > now.getTime() ? ('watching' as const) : ('on' as const),
    accounts: model?.accounts ?? 0,
    accountsNeeded: MIN_ACCOUNTS,
    trainedAt: model?.trainedAt.toISOString() ?? null,
    countsFrom: model?.readySince ? new Date(from).toISOString() : null,
  };
}
