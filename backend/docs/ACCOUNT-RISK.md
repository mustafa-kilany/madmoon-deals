# Suspicious-account checker

An internal tool that watches **accounts**, not messages. It **only flags**: it never hides, blocks,
suspends or emails anyone. Flagged accounts go to an admin queue (`RiskFlag`), and a person decides.

Code: `src/modules/risk/`: `signals.ts` (the rules), `behaviour.ts` (what an account did, as numbers),
`model.ts` and `learner.ts` (the small AI), `checker.ts` (scoring + queue), `triggers.ts` (when it runs).

## How it works

```
event (sign-up, log-in, new listing, offer, device proof, declined card, report, block, nightly run)
   └─► checkAccount(userId)
         ├─ each rule adds points (table below)
         ├─ score < 40 → nothing happens
         └─ score ≥ 40 and no open flag → RiskFlag(open) with the signals
                                            └─ optional: AI writes a 2–3 line summary for the admin
admin opens the queue → looks at the account → Dismiss (nothing wrong) or Action (warn / suspend)
```

## Rules (signals)

| Signal | When | Points |
|---|---|---|
| `disposable_email` | Email from a throwaway service (mailinator, yopmail, …) | 30 |
| `random_email` | Machine-made address, e.g. `k8x2q9z7w1@gmail.com` | 10 |
| `shared_device` | 2+ other accounts signed in on the same phone | 15 each, max 45 |
| `listing_burst` | 15+ listings in 24 h | 20 |
| `new_account_expensive` | Account under 2 days old selling something ≥ 1000 JOD | 10 |
| `reports_received` | 2+ different people reported the account or its listings (30 days) | 10 each, max 40 |
| `blocks_received` | 3+ people blocked the account (30 days) | 15 |
| `price_too_low` | A phone, laptop… at half the usual price of its model or less (5+ sellers of it; never cars) | 20 |
| `shared_serial` | A device (IMEI) another account showed first, and didn't sell here | 25 |
| `proofs_refused` | 3+ different proofs refused: another device, or used on another listing (not blurry ones) | 15 |
| `sales_fell_through` | 2+ paid sales, and 3 in 10, failed because of the seller | 20 |
| `message_burst` | 30+ sellers contacted for the first time in a day | 20 |
| `unpaid_wins` | 2+ auctions won and not paid within two days | 15 |
| `cards_refused` | 5+ declined cards in a day | 20 |
| `unusual_behaviour` | The behaviour checker's score is 60 or more (below) | 10 to 25 |

Threshold: **40** (`FLAG_THRESHOLD`). Tune the points once there is real data: if admins dismiss
most flags of one kind, lower its points.

After an admin decides, the account comes back within 90 days only for a new kind of signal, or 10 more points.

**Needs from the app (small change):** send a stable, random **device id** header
(`X-Device-Id`, generated once and stored in MMKV) on sign-up and log-in, so `shared_device` works.
Add it to `docs/API.md` when sign-in is built.

## Behaviour checker (the small AI)

Our own model, in our server: no outside service, no fee, nothing sent out.

- **What it learns:** every night at 03:00, from the last 30 days of every active account, how common each
  amount of each sign is ("1 in 40 sellers lists 6 things in a day"). The signs are in `model.ts` (`SIGNS`):
  listings in a day, prices, new people contacted, promises not kept, failed sales, refused proofs, shared
  phones and IMEIs, reports, blocks, declined cards. **Never chat text, names, emails, phones or places.**
- **The score, 0 to 100:** how rare an account's signs are together. Only worse than usual counts: volume is
  compared with finished deals (a busy honest shop isn't odd), being new only makes other signs weigh more,
  and what 1 in 10 people do counts nothing. The dashboard shows the top 3 reasons, each "about 1 in N".
- **It can't decide.** At most 25 points, below the 40 a flag needs; one kind of behaviour seen by a rule and by
  the AI stays below 40 too (`model.test.ts`).
- **Learning → watching → on.** Under 200 active accounts it says little and adds nothing. From the first night
  with 200 it only watches for 14 days; then its points count, by itself. The Suspicious accounts page shows
  which, and the 10 most unusual accounts meanwhile.
- **Learns from decisions:** suspended accounts and ones an admin dealt with don't teach it what's normal. Each
  flag keeps the counts of that day (`RiskFlag.behaviour`): with a few hundred decisions, a model trained on
  them would be better than this one.
- **Kept:** one row of totals (`BehaviourModel`), and a score only for accounts with something unusual
  (`BehaviourScore`), replaced every night and deleted with the account.

**Why not an isolation forest?** Compared on made-up accounts (2026-12-26; 2% of normal ones flagged): it found
59 to 71% of seven kinds of scammer, this one 88 to 99%, and it flagged honest shops twice as often.
**These accounts were invented by us, scammers included: the numbers chose the design, they are not its real
accuracy.** That can only be judged on real accounts, from what admins dismiss.

## Optional AI reviewer

Rules find the accounts; the AI only **explains** them to the admin in plain words, e.g.
*"New account (1 day), throwaway email, 3 other accounts on the same phone, 2 reports for 'scam'.
Looks like a repeat scammer making new accounts."* It never decides.

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`), through the official SDK `@anthropic-ai/sdk`.
  $4 per million input tokens and $20 per million output tokens. One flag is about 1–2 thousand
  tokens, so **a few cents per flag**.
- **Structured output:** ask for JSON `{ summary: string, likelyPattern: 'repeat_scammer' |
  'spam' | 'fake_reviews' | 'unclear' }` with `output_config.format`, so the admin list can filter
  by pattern.
- **Nightly run:** score all active accounts once a night and send the summaries through the
  **Message Batches API** (`client.messages.batches`), which costs **50% less** and finishes
  within 24 h. Live flags (e.g. right after a report) use a normal call.
- **Privacy:** send only the signals and account facts (age, sign-in method, verified, city).
  **Never names, emails, phone numbers or chat messages.** `checker.ts` already sends only these.
- **Setup:** an API key from https://console.anthropic.com → `ANTHROPIC_API_KEY` in `backend/.env`,
  then implement `AiReviewer` in `src/modules/risk/checker.ts`.

## Admin dashboard needs

- **Queue:** open flags, highest score first. For each: the signals, the AI summary, the user's
  listings, reports and other accounts on the same device.
- **Buttons:** Dismiss, Warn, Suspend (`User.suspended = true`), each with a note. Store who decided
  (`reviewedById`, `reviewedAt`).

## Ideas for later

- **"Pay outside the app" in chats:** a separate, message-level check (you chose accounts only for
  now). If added, it should also only flag.
- **Verified (Sanad) accounts get fewer points**, since they are tied to a real national ID.
- **Daily email digest to the team** with the new flags (a nightly job + any email service).
