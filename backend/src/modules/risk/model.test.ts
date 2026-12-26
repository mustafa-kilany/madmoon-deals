import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Behaviour } from './behaviour';
import { MAX_POINTS, unusualSignal } from './learner';
import { learn, rate, SIGNS, type SignKind } from './model';
import { behaviourSignals, FLAG_THRESHOLD } from './signals';

// Made-up accounts: a normal marketplace, busy shops and families on one phone included, and seven kinds
// of scammer. It shows the model does what it should, not how well it does on real people.

const nobody: Behaviour = {
  userId: 'x', ageDays: 100, deals: 0, sells: true, buys: true, listingsDay: 0, priceBelow: 0, newPeopleDay: 0, offersDropped: 0, unpaidWins: 0,
  salesPaid: 0, salesFailed: 0, proofsRefused: 0, sharedPhones: 0, sharedSerials: 0, reporters: 0, blockers: 0, cardsRefused: 0,
};

/** The same numbers every run (mulberry32). */
function dice(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const chance = (p: number) => next() < p;
  const about = (mean: number) => {
    let k = 0;
    for (let p = Math.exp(-mean), sum = p, u = next(); u > sum && k < 200; sum += p) p *= mean / ++k;
    return k;
  };
  const failed = (sales: number, p: number) => Array.from({ length: sales }, () => chance(p)).filter(Boolean).length;
  return { next, chance, about, failed };
}

function people(seed: number) {
  const { next, chance, about, failed } = dice(seed);
  const age = () => (chance(0.25) ? next() * 7 : 7 + next() * 200);
  const anyone = (ageDays: number): Behaviour => ({
    ...nobody, ageDays, sells: false, buys: false,
    sharedPhones: chance(0.06) ? 1 : chance(0.01) ? 2 : 0, reporters: chance(0.015) ? 1 : 0, blockers: chance(0.02) ? 1 : 0, cardsRefused: chance(0.05) ? 1 + about(0.5) : 0,
  });
  const sold = (salesPaid: number, p: number) => ({ salesPaid, salesFailed: failed(salesPaid, p) });
  const honest = {
    seller: () => ({ ...anyone(age()), sells: true, deals: about(1), listingsDay: 1 + about(1), priceBelow: chance(0.15) ? next() * 0.45 : 0, proofsRefused: chance(0.12) ? 1 : 0, ...sold(about(1.5), 0.06) }),
    buyer: () => ({ ...anyone(age()), buys: true, deals: about(2), newPeopleDay: 1 + about(3), offersDropped: about(0.4), unpaidWins: chance(0.05) ? 1 : 0 }),
    shop: () => ({ ...anyone(60 + next() * 200), sells: true, deals: 15 + about(25), listingsDay: 5 + about(9), priceBelow: next() * 0.35, proofsRefused: about(0.5), reporters: chance(0.12) ? 1 : 0, blockers: chance(0.1) ? 1 : 0, ...sold(20 + about(20), 0.05) }),
    family: () => ({ ...anyone(age()), buys: true, sharedPhones: 1 + about(1), newPeopleDay: about(1) }),
  };
  const scams = {
    bait: () => ({ ...anyone(next() * 6), sells: true, listingsDay: 2 + about(4), priceBelow: 0.5 + next() * 0.35, reporters: about(0.8), blockers: about(0.6), sharedPhones: about(0.8) }),
    farmer: () => ({ ...anyone(next() * 10), sells: true, buys: true, sharedPhones: 3 + about(3), listingsDay: about(2), newPeopleDay: about(2) }),
    spammer: () => ({ ...anyone(next() * 15), buys: true, newPeopleDay: 18 + about(15), blockers: about(1.2), reporters: about(0.7) }),
    cards: () => ({ ...anyone(next() * 4), buys: true, cardsRefused: 5 + about(5) }),
    troll: () => ({ ...anyone(next() * 60), buys: true, unpaidWins: 2 + about(2), offersDropped: 1 + about(2) }),
    stolen: () => ({ ...anyone(next() * 40), sells: true, sharedSerials: 1 + about(0.6), proofsRefused: 2 + about(2), priceBelow: next() * 0.5, listingsDay: 1 + about(2) }),
    quiet: () => ({ ...anyone(next() * 20), sells: true, deals: 2, priceBelow: 0.35 + next() * 0.25, reporters: about(0.7), ...sold(4, 0.5) }),
  };
  const normal = () => {
    const u = next();
    return honest[u < 0.52 ? 'seller' : u < 0.86 ? 'buyer' : u < 0.93 ? 'shop' : 'family']();
  };
  return { normal, honest, scams, many: <T>(n: number, one: () => T) => Array.from({ length: n }, one) };
}
const share = <T>(list: T[], is: (one: T) => boolean) => list.filter(is).length / list.length;

test('made-up accounts: scammers score high, normal ones and busy shops rarely do', () => {
  for (const [seed, size] of [[1, 200], [2, 200], [3, 1000], [4, 4000]] as const) {
    const { normal, honest, scams, many } = people(seed);
    // 1 in 100 it learns from is a scammer nobody has caught yet.
    const model = learn([...many(size, normal), ...many(size / 100, scams.bait)]);
    const high = (b: Behaviour) => rate(model, b).score >= 60;
    assert.ok(share(many(3000, normal), high) <= 0.02, `normal accounts, learned from ${size}: ${share(many(3000, normal), high)}`);
    assert.ok(share(many(1000, honest.shop), high) <= 0.03, `honest shops: ${share(many(1000, honest.shop), high)}`);
    const typical = (make: () => Behaviour) => many(500, make).map(b => rate(model, b).score).sort((a, b) => a - b)[250]!;
    const usual = typical(normal);
    for (const [kind, make] of Object.entries(scams)) assert.ok(typical(make) >= usual + 25, `${kind}, learned from ${size}: ${typical(make)} against ${usual}`);
    // The rules and the model together, on the scams that show several signs.
    for (const kind of ['bait', 'stolen'] as const) assert.ok(share(many(500, scams[kind]), high) >= 0.7, `${kind}, learned from ${size}: ${share(many(500, scams[kind]), high)}`);
  }
});

test('only what is worse than usual counts: not being new, not being busy with a good history, not what many do', () => {
  const { normal, many } = people(9);
  const model = learn(many(1000, normal));
  assert.deepEqual(rate(model, { ...nobody, ageDays: 0 }), { score: 0, reasons: [] });
  assert.equal(rate(model, { ...nobody, listingsDay: 30, deals: 200 }).score, 0);
  assert.ok(rate(model, { ...nobody, listingsDay: 30 }).score >= 30);
  assert.equal(rate(learn(many(100, () => ({ ...nobody, sharedPhones: 1 }))), { ...nobody, sharedPhones: 1 }).score, 0);
  // The same signs weigh more on a new account.
  const signs = { ...nobody, priceBelow: 0.7, reporters: 1 };
  assert.ok(rate(model, { ...signs, ageDays: 1 }).score > rate(model, signs).score);
});

test('the reasons: the strongest first, at most three, with the number and how rare it is', () => {
  const model = learn([...Array.from({ length: 199 }, () => nobody), { ...nobody, sharedPhones: 2 }]);
  const { reasons } = rate(model, { ...nobody, sharedPhones: 2, reporters: 2, blockers: 3, unpaidWins: 4 });
  assert.equal(reasons.length, 3);
  assert.deepEqual(reasons.map(r => r.oneIn), [201, 201, 201]); // nobody had these; 1 of 200 had the shared phone
  assert.deepEqual(rate(model, { ...nobody, sharedPhones: 2 }).reasons, [{ kind: 'shared_phones', value: 2, oneIn: 101 }]);
});

test('the AI alone, or one thing seen by a rule and the AI, never reaches the queue', () => {
  assert.ok(MAX_POINTS < FLAG_THRESHOLD);
  assert.deepEqual(unusualSignal({ score: 59, reasons: [] }), []);
  assert.equal(unusualSignal({ score: 60, reasons: [] })[0]!.points, 10);
  assert.equal(unusualSignal({ score: 100, reasons: [] })[0]!.points, MAX_POINTS);
  const model = learn(Array.from({ length: 5000 }, () => nobody));
  const extreme: Record<SignKind, Partial<Behaviour>> = {
    many_listings: { listingsDay: 99 }, cheap_device: { priceBelow: 0.95 }, many_new_people: { newPeopleDay: 99 }, offers_dropped: { offersDropped: 9 },
    unpaid_wins: { unpaidWins: 9 }, sales_failed: { salesPaid: 9, salesFailed: 9 }, proofs_refused: { proofsRefused: 9 }, shared_phones: { sharedPhones: 9 },
    shared_serials: { sharedSerials: 9 }, reported: { reporters: 9 }, blocked: { blockers: 9 }, cards_refused: { cardsRefused: 9 },
  };
  assert.deepEqual(Object.keys(extreme).sort(), Object.keys(SIGNS).sort());
  for (const [kind, one] of Object.entries(extreme)) {
    const b = { ...nobody, ageDays: 0, ...one };
    const points = [...behaviourSignals(b), ...unusualSignal(rate(model, b))].reduce((sum, s) => sum + s.points, 0);
    assert.ok(points < FLAG_THRESHOLD, `${kind}: ${points}`);
  }
});

test('the rules: at the line, and just under it', () => {
  const kinds = (b: Partial<Behaviour>) => behaviourSignals({ ...nobody, ...b }).map(s => s.kind);
  assert.deepEqual(kinds({}), []);
  assert.deepEqual(kinds({ priceBelow: 0.5, sharedSerials: 1, proofsRefused: 3, salesPaid: 6, salesFailed: 2, newPeopleDay: 30, unpaidWins: 2, cardsRefused: 5 }),
    ['price_too_low', 'shared_serial', 'proofs_refused', 'sales_fell_through', 'message_burst', 'unpaid_wins', 'cards_refused']);
  assert.deepEqual(kinds({ priceBelow: 0.49, proofsRefused: 2, salesPaid: 7, salesFailed: 2, newPeopleDay: 29, unpaidWins: 1, cardsRefused: 4 }), []);
  assert.deepEqual(kinds({ salesPaid: 1, salesFailed: 1 }), []);
});
