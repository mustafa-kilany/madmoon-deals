import { prisma } from '../../db';
import { readBehaviour, type Behaviour } from './behaviour';
import { scoreBehaviour, unusualSignal } from './learner';
import { accountSignals, behaviourSignals, FLAG_THRESHOLD, type Signal } from './signals';

const DAY = 86_400_000;
/** After an admin decided, only something new brings the account back this soon. */
const DECIDED_DAYS = 90;
const CLEARLY_WORSE = 10;

/** An admin already looked at this: the same signals, not clearly more of them. The AI's score moves a little every night, so it alone is nothing new. */
async function alreadyDecided(userId: string, signals: Signal[]) {
  const last = await prisma.riskFlag.findFirst({
    where: { userId, status: { not: 'open' }, reviewedAt: { gte: new Date(Date.now() - DECIDED_DAYS * DAY) } },
    orderBy: { reviewedAt: 'desc' },
    select: { signals: true },
  });
  if (!last) return false;
  const rules = (list: Signal[]) => list.filter(s => s.kind !== 'unusual_behaviour');
  const points = (list: Signal[]) => rules(list).reduce((sum, s) => sum + s.points, 0);
  const then = last.signals as Signal[];
  const seen = new Set(then.map(s => s.kind));
  return points(signals) < points(then) + CLEARLY_WORSE && rules(signals).every(s => seen.has(s.kind));
}

/**
 * Optional: writes a short explanation of the signals for the admin
 * (docs/ACCOUNT-RISK.md → AI reviewer). It only summarises; it decides nothing.
 */
export interface AiReviewer {
  readonly model: string;
  summarise(input: { signals: Signal[]; account: Record<string, unknown> }): Promise<string>;
}

/**
 * Checks one account and, when its score reaches the threshold and it has no
 * open flag yet, adds it to the admin queue. Returns the flag id, if any.
 * Run it after sign-up, after each listing, report or block, and nightly.
 */
export async function checkAccount(userId: string, reviewer?: AiReviewer, known?: Behaviour) {
  const behaviour = known ?? (await readBehaviour([userId]))[0];
  if (!behaviour) return undefined; // staff, or the account is gone
  const unusual = await scoreBehaviour(behaviour);
  const signals = [...(await accountSignals(userId)), ...behaviourSignals(behaviour), ...(unusual?.counts ? unusualSignal(unusual) : [])];
  const score = signals.reduce((sum, s) => sum + s.points, 0);
  if (score < FLAG_THRESHOLD) return undefined;

  const open = await prisma.riskFlag.findFirst({ where: { userId, status: 'open' } });
  if (open) return open.id;
  if (await alreadyDecided(userId, signals)) return undefined;

  await prisma.accountSignal.createMany({
    data: signals.map(s => ({ userId, kind: s.kind, points: s.points, details: s.details as object })),
  });

  let aiSummary: string | undefined;
  if (reviewer) {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { createdAt: true, method: true, verified: true, cityId: true },
    });
    // Never send names, emails or messages to the AI: the signals are enough.
    aiSummary = await reviewer
      .summarise({ signals, account: user })
      .catch(error => `AI summary failed: ${error instanceof Error ? error.message : error}`);
  }

  const flag = await prisma.riskFlag.create({
    data: {
      userId,
      score,
      signals: signals as object[],
      behaviour: { score: unusual?.score ?? null, reasons: unusual?.reasons ?? [], counts: behaviour },
      aiSummary,
      aiModel: aiSummary ? reviewer?.model : undefined,
    },
  });
  return flag.id;
}
