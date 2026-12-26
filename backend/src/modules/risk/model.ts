// The small AI (docs/ACCOUNT-RISK.md → Behaviour checker). It learns, from our own accounts, how common
// each amount of each sign is ("1 in 40 sellers lists 6 things in a day"). An account's score is how rare
// its signs are together. It only counts what is worse than usual: being different isn't a sign, being
// new isn't either (it only makes other signs weigh more), and anything 1 in 10 people do counts nothing.
//
// Compared with an isolation forest on made-up accounts (2026-12-26): it found more of the scammers and
// bothered honest shops half as often; every score is also exactly the sum of the reasons shown.

import type { Behaviour } from './behaviour';

type Sign = {
  /** Who it's compared with: people who sell, people who buy, or both. */
  among: 'sells' | 'buys' | 'all';
  /** 0 = nothing to see; higher = worse. Volume is judged against finished deals, so a busy honest shop isn't odd. */
  value: (b: Behaviour) => number;
  /** The number the admin sees. */
  shown: (b: Behaviour) => number;
};

export const SIGNS = {
  many_listings: { among: 'sells', value: b => Math.max(0, b.listingsDay - 2) / (1 + b.deals), shown: b => b.listingsDay },
  cheap_device: { among: 'sells', value: b => (b.priceBelow < 0.25 ? 0 : b.priceBelow), shown: b => Math.round(b.priceBelow * 100) },
  many_new_people: { among: 'buys', value: b => Math.max(0, b.newPeopleDay - 2) / (1 + b.deals), shown: b => b.newPeopleDay },
  offers_dropped: { among: 'buys', value: b => b.offersDropped, shown: b => b.offersDropped },
  unpaid_wins: { among: 'buys', value: b => b.unpaidWins, shown: b => b.unpaidWins },
  sales_failed: { among: 'sells', value: b => b.salesFailed / (b.salesPaid + 2), shown: b => b.salesFailed },
  proofs_refused: { among: 'sells', value: b => b.proofsRefused, shown: b => b.proofsRefused },
  shared_phones: { among: 'all', value: b => b.sharedPhones, shown: b => b.sharedPhones },
  shared_serials: { among: 'sells', value: b => b.sharedSerials, shown: b => b.sharedSerials },
  reported: { among: 'all', value: b => b.reporters / (1 + b.deals / 10), shown: b => b.reporters },
  blocked: { among: 'all', value: b => b.blockers / (1 + b.deals / 10), shown: b => b.blockers },
  cards_refused: { among: 'buys', value: b => b.cardsRefused, shown: b => b.cardsRefused },
} satisfies Record<string, Sign>;
export type SignKind = keyof typeof SIGNS;
const KINDS = Object.keys(SIGNS) as SignKind[];

/** For each sign: how many accounts it was learned from, and [value, how many had at least that]. */
export type Model = Record<SignKind, { of: number; steps: [value: number, accounts: number][] }>;
export type Reason = { kind: SignKind; value: number; /** 1 in this many accounts */ oneIn: number };
export type Score = { score: number; reasons: Reason[] };

const COMMON = 10; // what 1 in 10 do says nothing
const RAREST = 1000; // and one sign alone never says everything
const round = (n: number) => Math.round(n * 100) / 100;

const joins = (b: Behaviour, among: Sign['among']) => (among === 'all' ? b.sells || b.buys : b[among]);

export function learn(accounts: Behaviour[]): Model {
  const column = (kind: SignKind) => {
    const { among, value } = SIGNS[kind];
    const values = accounts.filter(b => joins(b, among)).map(b => round(value(b)));
    const count = new Map<number, number>();
    for (const v of values) if (v > 0) count.set(v, (count.get(v) ?? 0) + 1);
    let atLeast = 0;
    const steps = [...count].sort((a, b) => b[0] - a[0]).map(([v, n]): [number, number] => [v, (atLeast += n)]);
    return { of: values.length, steps: steps.reverse() };
  };
  return Object.fromEntries(KINDS.map(kind => [kind, column(kind)])) as Model;
}

/** 0–100: 0 = nothing unusual. About 1 in 200 normal accounts reaches 60. */
export function rate(model: Model, b: Behaviour): Score {
  const found = KINDS.flatMap(kind => {
    const value = round(SIGNS[kind].value(b));
    if (value <= 0) return [];
    const { of, steps } = model[kind] ?? { of: 0, steps: [] }; // a sign added since the last night
    const same = steps.find(([v]) => v >= value)?.[1] ?? 0;
    const oneIn = Math.min(RAREST, (of + 1) / (same + 1));
    const weight = Math.log(oneIn / COMMON);
    return weight > 0 ? [{ weight, reason: { kind, value: SIGNS[kind].shown(b), oneIn: Math.round(oneIn) } }] : [];
  }).sort((x, y) => y.weight - x.weight);
  const newness = 1 + 0.5 * Math.exp(-b.ageDays / 30);
  const total = found.reduce((sum, f) => sum + f.weight, 0) * newness;
  return { score: Math.min(100, Math.round(total * 10)), reasons: found.slice(0, 3).map(f => f.reason) };
}
