# Madmoon Deals website: the plan, from start to launch

Written 2026-11-28 on branch `feat/web-app`, **rewritten in full 2026-11-30**: the owner asked for the whole plan, from the start to the end, so the website fits the app in design, in use, in what it does and in how its code is written. The customer website at **madmoondeals.com**, on the same API and the same accounts as the phone app.

**Three files, read together:**

| File | What's in it |
|---|---|
| `PLAN.md` (this file) | What the website is, the decisions, every page's address, and every task in order with what "done" means |
| [`DESIGN.md`](DESIGN.md) | How it looks and behaves: the app's design pieces on the web, phone and computer layouts, and every page, state by state |
| [`PATTERNS.md`](PATTERNS.md) | How the code is written: folders, data, sign-in, live updates, forms, words, security, tests, and the checklist every task passes |

**Running it:** in Claude Code, from any folder, type **`/web-next`**. Claude takes the next task in §5, builds it the way these three files say, tests it, ticks it here and commits it. `/web-next status` only reports. `/web-next W3.4` does that one task. `/web-next 3` does the next three. Add `push` to push the commits at the end. §8 is the exact routine.

**Status:** ⬜ to do · 🔨 started · ✅ done · ⏸ waiting on someone else.
**Who:** 👤 the owner · 🤖 Claude · 👥 together.

---

## Where things stand (2026-12-05)

| Phase | What | Status |
|---|---|---|
| W0 | Set-up | ✅ 7 of 7 |
| W1 | The backend, for browsers | ✅ 8 of 8 |
| W2 | Foundations: shared data, sign-in, live updates, the design kit, browser tests | ✅ 9 of 9 |
| W3 | Browse, public and found by Google | 🔨 5 of 8 |
| W4 | Accounts | ⬜ |
| W5 | Buying | ⬜ |
| W6 | Selling | ⬜ |
| W7 | Trust and help | ⬜ |
| W8 | Test gates | ⬜ |
| W9 | Going live | ⏸ D4 (the host) and the domain |

**Next:** W3.5 (auctions, live; it reuses W3.3's listing browser), then W3.6 (what Google and WhatsApp read) and W7.4 (couriers, which changes W3.1's menu); W3.8 (👤 the owner looks at browsing) after W3.6.
**Open questions for the owner:** W-D15 (small coloured text) and W-D18 (saved items on phone and website). Neither stops the next tasks.

---

## 1. What it is, and what it isn't

* **Is:** the marketplace in a browser, on a phone and on a computer. Browse, search, buy, offer, bid, chat, sell, track orders, get help. Arabic first, English second, like the app.
* **Isn't:** the staff dashboard (that stays `admin/` on admin.madmoondeals.com). It isn't the courier app either: drivers stay on the phone (W-D6).
* **Why build it:**
  1. Google can't find app screens. A website can, so every listing can turn up in searches.
  2. People in Jordan share links on WhatsApp. A shared listing link should open a page with the photo, title and price, even for someone without the app.
  3. Sellers with many items (refurbished vendors) prefer a keyboard and a big screen.
* **The rule that doesn't change:** the server decides everything. The website only shows and asks. Prices, offers, bids, escrow, PINs, limits and checks are already in the backend. The website adds no business rules of its own.
* **The look doesn't change either:** the website is the app's design in a browser (W-D12). Wider screens put more of the same pieces side by side. DESIGN.md has the rules.

---

## 2. Decisions

| # | Question | Options | Recommended | Decided |
|---|---|---|---|---|
| W-D1 | Framework | **React Router 8 in framework mode** (server rendering on Vite) · Next.js · a plain Vite single-page app like `admin/` | **React Router 8.** It renders pages on the server, which Google and WhatsApp previews need. It uses the same Vite and the same router the dashboard already uses. It runs as a plain Node server in the same Docker setup as the API. A plain single-page app can't give link previews. | ✅ 2026-11-28 React Router 8 |
| W-D2 | Where the code lives | Same repo, folder `web-app/` · a new repo | **Same repo.** The backend, the dashboard and the shared code are here. One pull request checks the API and the website together. | ✅ 2026-11-28 |
| W-D3 | How the website stays signed in | **A cookie the browser's JavaScript can't read** · the token in `localStorage` | **Cookie.** A token in `localStorage` can be stolen by any script that gets onto the page, and a browser can't send an `Authorization` header on a live socket. Same `Session` table, so log-out, password reset and account deletion still end it. | ✅ 2026-11-28 as recommended (§7); built in W1.2 |
| W-D4 | Addresses | madmoondeals.com (web) · api. · admin. · cdn. | Chosen 2026-11-27. | ✅ |
| W-D5 | Language in the address | **`/ar/...` and `/en/...`**, Arabic the default · one address that changes language by setting | **In the address.** Google lists both languages separately, and a shared link opens in the language it was sent in. | ✅ 2026-11-28 as recommended |
| W-D6 | Couriers on the web | Phone only · also on the web | **Phone only.** They work on the road with the PIN screen. The website shows a courier account a "use the app" page. | ✅ 2026-11-28 phone only |
| W-D7 | Selling on the web in the first version | Yes · browse and buy only first | **Yes.** Photos from a computer are easier, and the backend already takes them. | ✅ 2026-11-28 yes |
| W-D8 | Hosting the website | **The same host as the API** (D4), as a second container · Vercel or Cloudflare | **Same host.** One bill, one place for logs. | ⏸ D4 |
| W-D9 | Payments on the web | Same provider as the app (D2) | Same. The bank's 3-D Secure page is a web page anyway. The fake provider (`PAYMENT_MODE=fake`) works in a browser now. Every item in `docs/BACKEND_REVIEW.md` H1–H9 applies just the same. | ⏸ D2 |
| W-D10 | Styling | **Tailwind 4** with the app's colours and fonts | **Tailwind 4.** The Figma Make prototype (`../figma-prototype`) is React + Tailwind 4 and the app's class names are Tailwind's, so markup copies almost straight across. | ✅ 2026-11-28 as recommended |
| W-D11 | Notifications on the web | The inbox + email first · browser push (Firebase web) later | **Inbox first.** `GET /me/notifications` and the live socket cover a page that's open. Push to a closed tab can come after launch. | ✅ 2026-11-28 as recommended |
| W-D12 | Look on a computer | The owner draws it · Claude makes mockups · copy the app's design | | ✅ 2026-11-28 **copy the app's design**: the same colours, logo, spacing, fonts, corners, shadows, icons and pieces as the phone app. Wider screens only put more of the same pieces side by side (DESIGN.md §3). |
| W-D13 | Launch | The website first · together with the app | | ✅ 2026-11-28 **together** (W9.5) |
| W-D14 | ID verification (Sanad) | On the web too · in the app only | | ✅ 2026-11-28 **on the web and in the app.** The owner asks MoDEE for the website's access too (W7.5). Verification only gives the Verified badge; it never blocks selling or buying, so nothing on the web waits for MoDEE. |
| W-D15 | Small coloured text | Keep the app's colours exactly · a darker shade of each colour, for small text only, in the app and the website together | Measured 2026-11-30. Small text needs 4.5 : 1 to be easy to read (the accessibility rule; Lighthouse checks it). The brand green on white is **3.1 : 1**, and so are the white words on green buttons. The condition tags: "New" 2.8, "Excellent" 4.2, "Loved" 3.9 ("Good" passes at 6.4). Grey text passes (4.7). **Recommended: one darker shade per colour, used only for small text and button words, added to `frontend/src/theme/colors.ts`, so the app and the website change together and the brand colours stay as they are everywhere else.** Until the owner answers, the website copies the app's colours exactly (W-D12) and W8.3 records the accessibility score as it is. | 👤 open |
| W-D16 | How pages get their data, and how changes are sent | | **Decided by Claude (technical; the owner can overrule):** public pages get their data on the website's server (a React Router `loader`, without any cookie), and the browser keeps it fresh with TanStack Query, as the app and the dashboard do. Everything signed in is fetched and changed from the browser, straight to the API with the cookie. **No React Router `action`s:** the website's server never holds anyone's session (W1.2), so it can't act for them. PATTERNS.md §4. | ✅ 2026-11-30 🤖 |
| W-D17 | Reading the API's answers | Each front end converts them itself · one converter for both | **Decided by Claude (technical):** the app's converters (API answer → app type: times to milliseconds, photos, the listing search query) move out of `frontend/src/services/*/http.ts` into `services/*/dto.ts` files with no React Native in them. The app and the website both use them, so a listing is the same `Item` on both, and the app's rules in `lib/` work on the website unchanged (W2.1). | ✅ 2026-11-30 🤖 |
| W-D18 | Saved items on the phone and the website | Kept on each device, like the app today · kept on the account, so a listing saved on the phone shows on the computer | The app keeps saved ids on the phone only (signed in; cleared on log-out). On the website that means per browser. **Recommended: on the account.** People will use both. It's a small backend piece (`GET`, `PUT`, `DELETE /me/saved`), the app's store switches to it, and the ids already on a phone are sent up once. Until the owner answers, W5.1 builds it per browser, like the app; switching later only changes the website's `useFavorites`. | 👤 open |
| W-D19 | A listing's address | `/ar/listing/<id>-<words from the title>` (the 2026-11-28 plan) · `/ar/listing/<id>` | **Decided by Claude (technical): `/ar/listing/<id>`.** Seeded and imported listings have ids with dashes (`mobiles-0`), so an id and the words after it can't be told apart. A short link reads better on WhatsApp, and Google ranks a page by its title and text, which the server renders. An auction listing uses the same address and shows the auction page, as the app's `useOpenItem` does. | ✅ 2026-11-30 🤖 |
| W-D20 | When the browser tests start | At the end (W8, the 2026-11-28 plan) · from W2 on | **Decided by Claude (technical): from W2.3 on.** CLAUDE.md says a change isn't done until a test fails without it. Every page task adds its Playwright test as it's built; W8 runs the whole set as a gate. | ✅ 2026-11-30 🤖 |
| W-D21 | Forms | | **Decided by Claude (technical):** React Hook Form + Zod, the app's versions (its email sign-up uses them), with the app's rules from `frontend/src/lib` inside the checks. The server checks everything again. | ✅ 2026-11-30 🤖 |

---

## 3. How it fits what's built

```
Browser ──(page request)──▶ madmoondeals.com        web-app: Node server, renders the page
                                    │                (public reads only, never signed in)
                                    └──▶ api.madmoondeals.com/v1 ──▶ PostgreSQL
Browser ──(fetch / live socket, with the cookie)──▶ api.madmoondeals.com/v1
Browser ──(photos)──▶ cdn.madmoondeals.com
```

* **The server renders public pages only:** home, categories, search, listings, auctions, the refurbished store, terms and privacy. Those are the ones Google and WhatsApp read. It calls the API without any user's cookie, so a page can never show one person's data to another.
* **Everything signed in runs in the browser** and calls the API directly with the cookie (`__Host-madmoon_session`, on api.madmoondeals.com only). That keeps the per-address limits honest: log-in is limited per address + email, and if the website's server sent every log-in, every visitor would share its one address. The server sends signed-in pages as a frame with a spinner; the browser fills them in.
* **Shared code, not shared screens.** The phone screens are React Native and can't run in a browser. What's shared, through the `@app/` alias (`../frontend/src`), and checked by `src/shared.test.ts` for any React Native creeping in:
  * `lib/*`: money, listing rules, places, Arabic-friendly search, delivery problem reasons, IBAN, dates, common passwords, types.
  * `services/*/dto.ts` (W2.1): the converters from API answers to app types; `services/queryKeys.ts`: the query keys; `services/negotiation/live.ts`: the live connection helpers; `services/api/errors.ts`: `ApiError` and its messages.
  * `i18n/en.json` + `ar.json`: the same keys and the same words. Words only the website needs go in `web-app/src/i18n/en.json` + `ar.json`, always both.
  * `legal/`: the same terms and `LEGAL_VERSION`. Accepting them on the web counts for the app, and the other way round.
  * `theme/`: colours, fonts, spacing. `config.ts`: the timings (`pollMs`, time-outs).
* **The API client** (`src/api/client.ts`, W0.5) is the website's only way to the API: on the server, public reads only and never a cookie; in the browser, the cookie, `X-Device-Id` and, on every change, `X-Requested-With: madmoon-web`. No `X-App-Build`: the website is always the newest.
* **Ports on this PC:** 5173 figma-prototype, 5174 dashboard, **5175 website**, 4000 API; 4100 and 5185 the backend and website the browser tests start for themselves (W2.3).

---

## 4. Pages

"On the server" ✅ = the server sends the whole page (Google and WhatsApp see it). "Frame" = the server sends the frame and a spinner, the browser fills it in, and the page is marked *noindex*. Every address exists from W2.4 on, showing "coming soon" until its task replaces it, so no link is ever broken while the website is built. `src/lib/urls.ts` builds every address; nothing else writes them by hand.

| Page | Address (Arabic shown; English is `/en/…`) | The app's screen | On the server | Task |
|---|---|---|---|---|
| Home | `/ar` | HomeScreen | ✅ | W3.2 |
| Certified Refurbished | `/ar/refurbished?…` | RefurbishedScreen | ✅ | W3.2 |
| Search | `/ar/search?q=…` | SearchScreen | ✅ (*noindex*) | W3.3 |
| Category + filters | `/ar/c/<category>?…` | CategoryScreen, FilterSheet | ✅ | W3.3 |
| Auctions | `/ar/auctions?…` | AuctionsScreen, WonAuctions | ✅ | W3.5 |
| A listing (fixed price) | `/ar/listing/<id>` | ProductScreen | ✅ | W3.4 |
| A listing (auction) | `/ar/listing/<id>` (the same address) | AuctionBiddingScreen | ✅ (placing bids: W5.3) | W3.5 |
| Terms, privacy | `/ar/legal/terms`, `/ar/legal/privacy` | LegalScreen | ✅ | W3.7 |
| Sitemap, robots | `/sitemap.xml`, `/robots.txt` | | ✅ | W3.6 |
| Sign in (the choice) | `/ar/account/sign-in?next=…` | AuthScreen | Frame | W4.1 |
| Email sign-up or log-in | `/ar/account/email?mode=signup\|login&next=…` | EmailAuthScreen | Frame | W4.1 |
| Forgot password | `/ar/account/reset-password` | ResetPasswordScreen | Frame | W4.1 |
| Account | `/ar/account` | ProfileScreen | Frame | W4.4 |
| ID verification | `/ar/account/id?sanad=…` (the backend builds this address: W1.5) | IdVerificationScreen | Frame | W7.3 |
| Saved | `/ar/saved` | SavedScreen | Frame | W5.1 |
| Make an offer | `/ar/listing/<id>/offer` | MakeOfferScreen | Frame | W5.2 |
| Chats | `/ar/chats`, `/ar/chats/<chat id>` | ChatsScreen | Frame | W5.2 |
| Checkout | `/ar/checkout/<listing id>?offer=<offer id>` | CheckoutScreen, LocationPrompt | Frame | W5.4 |
| My orders | `/ar/orders`, `/ar/orders/<order id>?payment=…` (the backend builds these: W1.5) | OrderTrackingScreen | Frame | W5.5 |
| Cancel, a problem | `/ar/orders/<order id>/cancel`, `/ar/orders/<order id>/problem` | OrderProblemScreen | Frame | W5.5 |
| Sell | `/ar/sell` | AddListingScreen, TestCertificateField | Frame | W6.1, W6.2 |
| Edit a listing | `/ar/listing/<id>/edit` | EditListingScreen | Frame | W6.3 |
| My sales | `/ar/sales` | MySalesScreen | Frame | W6.3 |
| Payout account | `/ar/sales/payout` | PayoutAccountScreen | Frame | W6.3 |
| Notifications | `/ar/notifications` | NotificationsScreen, NotificationBell | Frame | W7.1 |
| Support | `/ar/support?order=<order id>` | SupportScreen | Frame | W7.2 |
| Report | `/ar/report?listing=<id>` or `?user=<id>` | ReportScreen | Frame | W7.6 |
| A courier's account | any page | (phone only) "use the app" | Frame | W7.4 |
| The kit (development only) | `/dev/kit` | | | W2.8 |
| Not found, error | anything else | | ✅ 404 / 500 | W0.1 ✅, W3.1 |

---

## 5. Phases and tasks

Each task: what to build, the app's files it copies, the API it uses, and **Done when** (all of it, every time, plus the checklist in PATTERNS.md §13). "Needs" lists the tasks that must be ✅ first. One task = one commit.

### W0. Set-up ✅ 🤖

#### W0.1 ✅ The project
- **Result (2026-11-28):** React Router 8.5.1 framework mode, React 19.3.1, Vite 8.3.8, Tailwind 4.3.5, TypeScript 6.0.3; dev, build, start, typecheck; `/` → `/ar`, `/ar` right to left, `/en` left to right, other addresses 404. Lint: ESLint 10, with `ml-`/`text-right`-style classes as errors.

#### W0.2 ✅ The app's colours, fonts and logo
- **Result (2026-11-28):** `tailwind.config.ts` reads the app's `colors.ts` + `typography.ts` (the same class names as the app); the app's 8 font files and logo used straight from `frontend/assets`, nothing copied. The fonts are .ttf (1.4 MB together): W8.3 turns them into small .woff2 files.

#### W0.3 ✅ Both languages
- **Result (2026-11-28):** i18next 26.5.2 + react-i18next 17.1.0 (the app's versions), one instance per language, typed keys; `npm test` checks both languages have every website key and no empty text.

#### W0.4 ✅ The app's shared code, without React Native
- **Result (2026-11-28):** `types.ts` has its own `ImageSource` and takes icon names from `components/icons/names.ts`. `src/shared.test.ts` follows every import from the shared files and fails on any React Native package (it failed on the old `types.ts`). App: types, lint, 278 tests.

#### W0.5 ✅ The API client
- **Result (2026-11-28):** `src/api/client.ts` uses the app's own `ApiError` + `errorMessageKey`; on the server only public GETs with no cookie (anything else throws), in the browser `credentials: 'include'`, `X-Device-Id`, `X-Requested-With: madmoon-web` on every change, 401 signs out except on `/auth/*`. `contract.test.ts` fails on any endpoint the website calls that isn't in `docs/API.md`. `API_URL` (server) and `VITE_API_URL` (browser), default `http://localhost:4000/v1`.

#### W0.6 ✅ Security headers
- **Result (2026-11-28):** `src/security.ts` + `src/entry.server.tsx`: a fresh nonce per page, `script-src 'self' 'nonce-…'`, `connect-src` only the API and its live socket, no framing, HSTS when the API is https, location allowed for checkout only. Checked in Chrome: 0 violations; with the nonce taken out the page doesn't start.

#### W0.7 ✅ CI
- **Result (2026-11-28):** a `web-app` job (types, lint, unit tests, build) that deliberately doesn't install `frontend/`, so React Native creeping into the website fails it; `npm audit` and weekly Dependabot for `web-app/`. Found and fixed: Vite read the app's `tsconfig.json` for shared files (`tsconfig: './tsconfig.json'`). Not run on GitHub yet (it runs on the next push).

### W1. The backend, for browsers ✅ 🤖

Every item gets an end-to-end test that fails without it (CLAUDE.md) and a line in `docs/SECURITY_PLAN.md` (part S12).

#### W1.1 ✅ CORS for the website
- **Result (2026-11-28):** `WEB_ORIGIN` (required in production, https); CORS with credentials for that origin only, never on `/v1/admin`; look-alike origins get nothing; `Vary: Origin` always. `settings.e2e.ts`; full e2e 284; `check:attack` clean. S12.1.

#### W1.2 ✅ The cookie session
- **Result (2026-11-28), better than planned:** `__Host-madmoon_session` with **no Domain** (only api.madmoondeals.com ever gets it; the website's own server never does), and the website's sign-in answer carries no token. `webSession.e2e.ts` 9 tests (log-out, password reset, suspension, deletion end it; never opens `/v1/admin`); full e2e 293. S12.2.

#### W1.3 ✅ No forged requests from other sites
- **Result (2026-11-28), stricter than planned:** a change signed in by the cookie needs the Origin **and** `X-Requested-With: madmoon-web`, always (`refuseForgedRequests`). Refused: another site, a look-alike, no origin, no or wrong header, a plain form post. Fails with the guard off; full e2e 294. S12.3.

#### W1.4 ✅ The live socket takes the cookie
- **Result (2026-11-28):** the website's origin may open live connections, and the cookie counts on `/v1/me/live` only from `WEB_ORIGIN`. `liveWeb.e2e.ts` (hears a new message through the cookie; other sites and no origin refused); full e2e 298. S12.4.

#### W1.5 ✅ Back to the website after Sanad and the bank's card check
- **Result (2026-11-30):** `backend/src/lib/webReturn.ts`: a start from the website records only `web-ar`/`web-en` (from `lang` in the body); Sanad seals it at the end of its `state` (hashed and looked up whole, so changing it finds no check), the bank returns through `GET /v1/payments/callback/:site` (anything but `web-ar`/`web-en` is 404). Both answer 303 to `WEB_ORIGIN` + a fixed page: `/<lang>/account/id?sanad=<outcome>`, `/<lang>/orders/<order id>?payment=<outcome>` (unknown payment → `/<lang>/orders?payment=unknown`). The phone's pages are unchanged. `webReturn.e2e.ts` 4 tests; with the four route changes taken out 3 fail (paid on the website, a strange marker, Sanad), the phone's test still passes. Full e2e 303 (302 pass, 1 skipped); `check:attack` 18 271 checks, no problems; unit 36; typecheck. `authz.e2e.ts` lists the new public callback. `docs/API.md` and S12.5 ✅.

#### W1.6 ✅ A light list of listings for the sitemap
- **Result (2026-11-30):** `GET /v1/sitemap/listings?cursor=&limit=` → `{ items: [{ id, updatedAt }], nextCursor }`, by id, up to 5 000 a page (`limit` 1–5000, else 422), `Cache-Control: public, max-age=600`. It lists what a signed-out visitor can browse, the same rule as `GET /listings`: on sale, auctions not ended, not hidden by reports, seller not suspended. `sitemap.e2e.ts` 2 tests (withdrawn, reserved, sold, ended, reported and suspended left out; pages of 2 chain to the end; 5 001 listings take two pages, the first exactly 5 000); both fail without the route (404). `authz.e2e.ts` lists it as public. Full e2e 305 (304 pass, 1 skipped); typecheck; `docs/API.md` §5c.

#### W1.7 ✅ `check:attack` covers the cookie
- **Result (2026-11-30):** `backend/scripts/attack-check.ts` signs in on the website (cookie, no token in the answer) and tries: changes with no Origin, another site, a look-alike, the http address, `Origin: null`, no or the wrong `X-Requested-With`, plain form posts (all 403, nothing changed; the real change works; the cookie never opens `/v1/admin`); the cookie replayed after log-out, a password reset and account deletion (401, also on the live socket); the live socket from other sites or no origin (refused, from `WEB_ORIGIN` it opens); 11 strange markers on `/payments/callback/:site` (404, 422 for a NUL byte, never a redirect) and on the Sanad callback (never leaves the website). With `refuseForgedRequests` switched off: 13 problems. Final: 18 497 checks, no problems. S12.7 ✅; `INTERNAL_READINESS_PLAN.md` G4 line updated.

#### W1.8 ✅ The website's server can read without being limited
- **Result (2026-11-30):** `backend/src/modules/catalog/publicReads.e2e.ts` runs with the real limits (`RATE_LIMIT_MULTIPLIER=1`, not the test runner's 50×): 300 reads of `/listings`, `/listings/:id`, `/categories` and `/cities`, 25 at a time, from one address, all 200. With a 200-a-minute per-address limit on the API it fails. Comments in `app.ts` (the flood fence) and `lib/rateLimit.ts` point at it. Full e2e 306 (305 pass, 1 skipped), unit 36, typecheck. **Found:** the API's flood fence (3 000 requests a minute per address, all of `/v1`) still applies to the website's server: see §6.

### W2. Foundations ✅ 🤖

Nothing new for a visitor yet, except the kit page. Everything the pages need is built once here, the app's way.

#### W2.1 ✅ One converter for the app and the website
- **Result (2026-11-30):** the owner chose to change the app for it (asked again on the day: "change the phone app too"). In the app, each area's answer types and converters moved from `http.ts` into `services/<area>/dto.ts` (catalog: `listingParams`, `toCategory`, `toItem`, `toListingPage`, `toCertificateCheck`; negotiation: `toOffer`, `toBid`, `toThread`, `toMessage`; orders: `toOrder`, `toProblem`; courier: `toDelivery`); `support.ts` and `notifications.ts` became folders (`index.ts` + `dto.ts` with their types, `toSupportChat`, `toSupportMessage`, `toInbox`), so every import stayed the same; the keys moved to `services/queryKeys.ts`, re-exported by `queryClient.ts`. No screen or hook changed; two tests import `listingParams` from its new place. App: typecheck, lint (0 errors, the same 4 old warnings), 278 tests. Website: `__DEV__` is defined by `vite.config.ts` (true on the development server, false in a production build, as the app's debug and release builds) and `vitest.config.ts`, declared in `src/globals.d.ts`; `shared.test.ts` follows 10 more files (`config.ts`, `services/payments`, `api/wire.ts`, `queryKeys.ts`, the five dto.ts, `negotiation/live.ts`) and runs the converters, `config.pollMs`, `queryKeys` and the pretend card tokenizer. A `react-native` import planted in `support/dto.ts`, and the API client planted in `notifications/dto.ts`, fail it (the second reached `react-native-mmkv` and `react-native-keychain` through the client). Website: typecheck, lint, 28 tests, build. `DEVELOPMENT_GUIDE.md` and `docs/API.md` point at `dto.ts`. **For W5.4:** a production build has `__DEV__` false, so the app's pretend card tokenizer refuses there, as in the app's release build; the browser tests' checkout needs a way to pay on the built site.

#### W2.2 ✅ Data on the website: loaders and TanStack Query
🤖 · Needs: W2.1
- **What:** W-D16, PATTERNS.md §4. TanStack Query (the app's version, pinned): a fresh `QueryClient` for each page the server renders, one per browser tab, the app's defaults (`staleTime` 60 s, `retry` 1), the app's `queryKeys`. `features/catalog/api.ts` (categories, filters, cities, listings, one listing, bids, my listings, won auctions) with the shared converters, and hooks with the app's names (`useCategories`, `useCatalogMeta`, `useListings`, `useItem`, `useBids`, …). The loader pattern: server data seeds the cache, so nothing is fetched twice when the page starts. A "can't reach the server" page when the API is down.
- **App source:** `features/catalog/hooks/useCatalog.ts`, `services/catalog/http.ts`, `services/queryClient.ts`.
- **Done when:** unit tests for the catalog calls (paths, converters); a test that a seeded page makes no second request when it starts; the contract test passes; the home placeholder shows 8 listings rendered on the server (seen with JavaScript off; W3.2 replaces it); typecheck, lint, test, build.
- **Result (2026-11-30):** `@tanstack/react-query` 5.104.4 (the app's, pinned). `src/api/queryClient.ts`: `makeQueryClient()` with the app's defaults and the app's `queryKeys`; `root.tsx` makes one per rendered page and per tab (`useState`). `features/catalog/api.ts`: categories, filters, cities, listings, one listing, bids, my listings, won auctions, with the app's converters. `features/catalog/hooks.ts`: the app's hooks and keys (`useCategories`, `useCategoryFilters`, `useCities`, `useCatalogMeta`, `useListings`, `useRefurbishedSummary`, `useListingTotal`, `useItem`, `useItemsByIds`, `useBids`, `useAuctionsWon`, `useMyListings`); each takes the loader's data as `initial`, built by `*Query()` option functions the tests use. `useAuctionsWon` and `useMyListings` take `{ enabled }` until the session store (W2.4). The bids and won-auctions keys are the app's literal ones (`['bids', id]`, `['auctions-won']`, not in `queryKeys`). `src/api/loadPublic.ts`: a public loader's API failure becomes a real status: `NOT_FOUND` → 404; no answer, 5xx or `RATE_LIMITED` → 503, the "can't reach the server" page in `root.tsx`'s ErrorBoundary (`web.serverDown` + Try again, which reloads the same address). The home placeholder's loader reads `GET /listings` on the server and shows 8 listings. Tests: `api.test.ts` (each call's path, an id with `/` and `?` escaped, the search string with a cursor, times and photos converted), `hooks.test.ts` (a seeded listing, first page, categories and bids start with no request; with the seeding taken out of `hooks.ts` 3 of its 4 tests fail), `loadPublic.test.ts` (404, 503 for four failures, others left alone); the contract test passes with the new calls. Checked with the built site on a spare port against the API on another (the owner's 4000 and 5175 untouched): `/ar` and `/en` HTML fetched with no JavaScript carry 8 listings with titles and prices and the right `lang`/`dir`; with no API behind it, `/ar` and `/en` answer 503 with the message; an unknown address is still 404. Website: typecheck, lint, 48 tests, build. `npm audit`: the same 7 moderate warnings as before, all in the lint tooling (typescript-eslint), none from TanStack Query. **For W2.3:** also check in a real browser that a seeded page makes no request to the API when it starts.

#### W2.3 ✅ Browser tests (Playwright)
🤖 · Needs: W2.2
- **What:** W-D20, PATTERNS.md §12. Playwright (pinned) and `npm run e2e` in `web-app`. A runner like `frontend/.maestro/run-all.cjs` starts its own backend on port 4100 (its own database `madmoon_web_e2e_test`, migrations, seed, `PAYMENT_MODE=fake`, `SANAD_MODE=fake`, `DEV_EMAIL_CODE=123456`, `RATE_LIMIT_MULTIPLIER=20`, `WEB_ORIGIN=http://localhost:5185`) and the built website on port 5185 (a development-server mode too, for W2.8), and never touches the development database or the owner’s ports 4000 and 5175. Helpers: sign in through the API, the four views (phone 390 × 844 and computer 1280 × 800, each in Arabic and English), fail on any console error or hydration warning, screenshots into `web-app/e2e/shots/` (not committed). A section in `HOW_TO_RUN.txt` and a row in CLAUDE.md's commands table.
- **Done when:** the first spec (home loads with `<html lang dir>` right and no console errors, in the four views) passes, and fails when a console error is planted (show it); the owner’s `npm run dev` in `backend` (4000) and in `web-app` (5175) can keep running while it does.
- **Result (2026-11-30):** `@playwright/test` 1.65.1 (pinned, out 17 days) with Chromium. `npm run e2e` → `e2e/run.cjs`: refuses if 4100 or 5185 is taken; empties, migrates and seeds `madmoon_web_e2e_test` (the plan said `madmoon_web_e2e`, but `backend/scripts/empty-db.ts` only empties `*_test` databases, the app's own runner uses `madmoon_e2e_test` too); starts the API on 4100 with the plan's settings and `WEB_ORIGIN=http://localhost:5185`; builds the website into `build-e2e/` (`react-router.config.ts` reads `WEB_BUILD_DIR`, so `build/` is never replaced) and serves it on 5185, or `--dev` starts the development server there (its own Vite cache `node_modules/.vite-e2e`, and a warm-up visit first, since Vite prepares libraries on the first visit and reloads); stops everything at the end, logs in `e2e/results/`. `playwright.config.ts`: the four views `phone-ar`, `phone-en`, `computer-ar`, `computer-en`. `e2e/support/fixtures.ts`: `lang`, `open` (waits for `html[data-hydrated]`), `t` (the words from the app's and the website's i18n files), `shot` (`e2e/shots/<name>-<view>.png`), `signIn` (through `POST /auth/login` from the website's origin with its header: the cookie session), and every test fails on a console error, a hydration warning, an uncaught error, a failed request or a 5xx answer unless it calls `allowProblem`. `e2e/home.spec.ts`: `lang`/`dir`, title, heading, 8 listings, **no `/listings` request when the page starts** (W2.2's seeding in a real browser), the language switch, the sign-in helper (`GET /me` answers the buyer). 12 passed on the built site; with `console.error` planted in `root.tsx` both page tests fail with it in the list. **Found and fixed:** on the development server every page had a hydration mismatch (the owner saw it in the console): the server gave React Router's critical-CSS `<style>` the page's nonce and the browser gave it none. `useNonce()` now reads the same nonce back from the page's scripts in the browser and `root.tsx` passes it to `<Links>`; the `--dev` run failed on it before and passes after. The owner's API (4000) and website (5175) ran the whole time. Website: typecheck, lint, 48 tests, build. `HOW_TO_RUN.txt`, `web-app/README.md`, CLAUDE.md. `e2e/shots/`, `e2e/results/` and `build-e2e/` aren't committed.

#### W2.4 ✅ Who's signed in, the stores, and the sign-in gate
🤖 · Needs: W2.2, W2.3
- **What:** PATTERNS.md §5. zustand (the app's version) stores shaped like the app's: `session` (the user; only id, name, picture, role and verified are kept in `localStorage`, as a hint), `toast`, `ui` (menu and filters open), `favorites` (per browser for now, W-D18: signed in only, cleared on log-out), `history` (8 recently viewed, 6 recent searches), `browse` (choices per page). In the browser at start, `GET /me` decides who's signed in; a 401 anywhere signs out and clears private data. `useRequireAuth(to)` and an `account` layout route that sends a guest to sign-in with `next`; `isSafeNext` lets only our own `/ar|en/…` paths through. `lib/urls.ts` builds every address in §4. Every address in §4 is registered now, with a "coming soon" page (*noindex*) until its task replaces it.
- **Done when:** unit tests: `isSafeNext` refuses `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:alert(1)`, `/fr/x`, `%2F%2Fevil.com` and the like, and allows `/ar/orders/SA-123456`; sign-out clears saved items and private queries; `urls.order('ar', 'SA-1')` and `urls.idVerification('ar')` match what `backend/src/lib/webReturn.ts` builds (the test reads both); a guest opening `/ar/orders` lands on `/ar/account/sign-in?next=%2Far%2Forders`; typecheck, lint, test, build.
- **Result (2026-12-01):** zustand 5.0.15 (the app's, pinned). `src/stores/`: `session` (`status` unknown → guest or signedIn, `user`, a kept `hint` of id, name, picture, role and verified, no email), `favorites` (per browser, W-D18), `history` (8 viewed, 6 searches), `toast`, `ui` (menu, filters), `browse`, each the app store's shape; the kept ones use `skipHydration` and load in `root.tsx`'s effect (`stores/persist.ts`; the server gets a storage that keeps nothing), then `startSession()` asks `GET /me`: 200 signs in, 401 makes a guest, no answer leaves 'unknown'. A 401 on any signed-in call signs out through `setSignedOutHandler`. Sign-out removes saved items, the hint and the **private** queries only (`removePrivateQueries`: me, chats, offers, support, notifications, courier, won auctions); public listings stay. The browser's `QueryClient` is now one per tab (`getQueryClient`), a new one per page on the server. `hooks/useRequireAuth` and `hooks/useLang`; `routes/account-only.tsx`: a spinner while unknown, a guest to `urls.signIn(lang, path + search)`, else the page (courier W7.4, terms W4.5 to come), *noindex*. `lib/urls.ts` builds every §4 address; `lib/safeNext.ts`. `routes.ts` registers all 30 addresses, each on `routes/coming-soon.tsx` (*noindex*) until its task. Tests: `safeNext.test.ts` (8 allowed, 28 refused: `//evil.com`, `/evil.com`, `https://evil.com`, `javascript:`, `/fr/x`, `%2F%2Fevil.com`, `/ar/%252F…`, `/ar/../..`, line breaks…; with the path check taken out 5 fail), `urls.test.ts` (reads `identity/routes.ts`, `payments/routes.ts` and `webReturn.ts` and checks `urls.idVerification`, `urls.order`, `urls.orders` match; every route in `routes.ts` has a `urls` builder), `session.test.ts` (sign-out clears saved items and private queries and keeps public ones; no email kept; /me 200, 401, no answer; a 401 elsewhere signs out). `e2e/session.spec.ts`: a guest on `/ar/orders` lands on `/ar/account/sign-in?next=%2Far%2Forders` (and the search parameters survive), signed in the page shows, every public and sign-in address answers 200 *noindex*; with the gate's guest line switched off both guest tests fail. A guest's `/me` 401 is the one console error the fixtures allow. Website: typecheck, lint, 97 unit tests, build, 28 browser tests (4 views).

#### W2.5 ✅ Live updates
🤖 · Needs: W2.4
- **What:** PATTERNS.md §6. `src/api/live.ts` uses the app's `connectLiveAccount`, `applyAccountEvent`, `connectLiveBids` and `applyLiveBid` (shared). `useLiveAccount()` runs once in the language frame for a signed-in customer: the cookie socket to `/v1/me/live`, closed while the tab is hidden and opened again when it's back (as the app does in the background), catching up after each reconnect. `useLiveAuction(itemId)` for an auction page: the public socket plus the polls from `config.pollMs`. The app's `useReconnecting` drives the reconnecting banner.
- **App source:** `features/offers/hooks/useLiveAccount.ts`, `features/auctions/hooks/useLiveAuction.ts`, `services/negotiation/live.ts`.
- **Done when:** unit tests with a fake WebSocket: a chat event refreshes the chats query; a bid updates the listing and its bids; a hidden tab closes the socket and a visible one reopens it; checked against the local API: a chat message sent through the API reaches the website's cache within a second; typecheck, lint, test, build.
- **Result (2026-12-01):** `src/api/live.ts` with the app's `connectLiveAccount`, `applyAccountEvent`, `connectLiveBids`, `applyLiveBid`: `whileVisible()` (closes on a hidden tab, reopens when it's back), `startLiveAccount()` (the cookie socket to `/v1/me/live`, catching up chats, support and notifications on each connect), `startLiveAuction()` (the public socket; bids into the listing and its bids), and the hooks `useLiveAccount(enabled)` (in `routes/lang.tsx`, for a signed-in customer, not a courier), `useLiveAccountStatus()`, `useLiveAuction(itemId)` (with `pollMs`: `config.pollMs.auctionLive` while up, `auction` while down). `live.test.ts` with a pretend WebSocket and tab (8 tests): a chat event refreshes chats and offers and not listings; connecting catches up; a bid updates the price, bid count, end time and bids; junk is ignored; hidden closes, visible reopens, stopped stays closed. `e2e/live.spec.ts` against the test API: signed in on the website, a message sent through the API with a phone-style token reaches the website's cache inside a second; with the frame's `useLiveAccount` switched off it fails. **Found and fixed:** CI installs no `frontend/` packages, and the shared `negotiation/live.ts` (since W2.1) imports TanStack Query's types, so the website's typecheck would have failed on GitHub (shown by moving `frontend/node_modules` aside: 3 errors). `tsconfig.json` now points `@tanstack/react-query` at the website's copy, and Vite and Vitest `dedupe` React, TanStack Query and zustand. The app's `hooks/useReconnecting.ts` imports React at run time, so the website keeps a copy (`src/hooks/useReconnecting.ts`; `useReconnecting.test.ts` fails if they differ): importing it made two Reacts in the server build (every page 500), PATTERNS.md §1. Typecheck, 106 unit tests and the build pass with and without `frontend/node_modules`. The test build (`VITE_E2E`) shows the cache and the socket's status to the specs; a real build has neither (checked in `build/`). Lint, 29 browser tests (4 views; the live one in one view) on the built site, 7 on the development server.

#### W2.6 ✅ The design kit, part 1: base and controls
🤖 · Needs: none
- **What:** DESIGN.md §1, §2 and §4 in code. `app.css` base: focus ring, hover rules, pointer cursor, text selection, less motion when asked, the phone's safe areas. One component per app component, with the same name, props and classes: `Icon` (every name in `iconNames`, the app's SVG paths, directional ones turn round in Arabic), `MadmoonMark` and `MadmoonLogo`, `Text` and `Heading`, `Ltr`, `Price`, `TimeLeft`, `Spinner`, `Button`, `TextField` (also multi-line), `Select` (the browser's own list, in the app's box), `Chip`, `Badge`, `ConditionTag`, `Card`. Testing Library for component tests (pinned). Two lint rules: no colour codes in class names, and no text typed straight into the page (only `t()`).
- **Done when:** a test fails if an icon in `iconNames` is missing or extra; component tests cover each state (disabled, loading, error, selected, right to left); the lint rules catch a planted `bg-[#fff]` and a planted `<p>Hello</p>` (show it); typecheck, lint, test, build.
- **Result (2026-12-01):** `app.css`: the focus ring on `:focus-visible`, a pointer on buttons and selects, `selection:` in the soft yellow, everything instant under `prefers-reduced-motion`; the viewport has `viewport-fit=cover` for the phone's safe areas. Pieces, each naming its app source: `components/icons/Icon.tsx` (currentColor; a label makes it an image, otherwise hidden; ChevronLeft/Right turn round in Arabic by themselves, so web code names them as in English) with `icons/paths.tsx` **made from the app's `icons/index.tsx`** by `paths.test.ts` (a file snapshot: the app's `<Path>` → `<path>`…; it fails when the app's icons change, `npx vitest run src/components/icons -u` takes the change); `MadmoonMark`, `MadmoonLogo` (the app's drawing, colours from `@app/theme/colors`; one label for the whole logo); `ui/Text`, `Heading` (real h1–h3), `ui/Ltr` + `ltr()`, `Price`, `TimeLeft` (with `hooks/useNow.ts`, one 1-second clock paused in a hidden tab, the server's text kept until the page starts), `ui/Spinner`, `ui/Button` (a `<button>`, or a link with `to`; loading = spinner + `aria-busy` + blocked; disabled = `opacity-40`; hover per DESIGN.md §2), `ui/TextField` (a real `<label>`, the message tied by `aria-describedby`, `aria-invalid`, the count, `ltr`, `multiline`), `ui/Select` (the browser's `<select>` in the app's box; the app's `display` prop has no web equivalent), `ui/Chip` (`aria-pressed`), `ui/Badge`, `ConditionTag`, `ui/Card`. `hooks/useLang.ts` adds `useWordsLang()` (the language of the words around a piece). Testing Library 16.3.3 (+ dom 10.4.2, user-event 14.6.12) with jsdom 31.0.1, pinned; `src/test/render.tsx` renders a piece in a language, its direction and a router. `components/kit.test.tsx` (26 tests: every icon drawn, labels, Arabic chevrons, the filled heart; Text defaults; Heading level; Ltr; Price in both languages; TimeLeft ticking and ended; Spinner; Button pressed, disabled, loading, as a link; TextField label, error, hint, count, ltr, textarea; Select; Chip on/off; Badge; ConditionTag; Card); with the `More` icon taken out of `paths.tsx`, 3 tests fail. **Lint:** three rules in `eslint.config.js`, with `no-restricted-syntax` rather than a new plugin (PATTERNS.md §1.6): no colour code in a class (`-[#…]`, `rgb(`, `hsl(`, `oklch(`), no words typed into a page (JSX text, string children, and `alt`, `title`, `placeholder`, `aria-label`, `label` attributes; tests may), and the start/end rule now also checks template strings, where class lists live (it only checked plain strings before). A planted `bg-[#fff]`, `ml-2` in a template, `<p>Hello</p>`, `alt="صورة"`, `text-[rgb(0,0,0)]` and `{'Typed'}`: 6 errors. Typecheck, 134 unit tests and the build pass with and without `frontend/node_modules`; lint. **Browser tests:** a run stopped by the PC going to sleep showed the seeded photos come from images.unsplash.com, so the tests needed the internet: `e2e/support/fixtures.ts` now answers those with a blank square; 29 passed (15 s).

#### W2.7 ✅ The design kit, part 2: the bigger pieces
🤖 · Needs: W2.6
- **What:** DESIGN.md §4. `ProductCard`, `ProductGrid` (2 → 3 → 4 → 5 columns; "Show more", and more loads as you reach the end), `ItemRail`, `CategoryTile`, `StatusView`, `EmptyState`, `Toast`, `Sheet` (a bottom sheet on a phone, a centred window on a computer, on the browser's `<dialog>`), `ConfirmDialog`, `ReadMoreText`, `UnreadBadge`, `ReconnectingBanner`, `SearchablePicker`, `CityPicker`, `BackButton`, `PageHeader` (the app's white header bar).
- **Done when:** component tests for each: Esc closes a sheet and focus goes back to the button that opened it; arrow keys and Enter work in the pickers; a guest pressing a card's heart gets the app's "sign in to save" toast; typecheck, lint, test, build. (The grid's columns need a real browser: W2.8.)
- **Result (2026-12-01):** in `src/components/`, each naming its app source: `ProductCard` (an `<article>`: photo and words one link with the title as its name, the heart a separate `aria-pressed` button over the photo with a 44 px target, Verified, the countdown band, warranty, Bid now as a link and "ended" once over; redraws only when the auction ends, `useHasEnded` in `hooks/useNow.ts`), `ProductGrid` (2 → 3 → 4 → 5 columns, "Show more" (`web.showMore`) and the next page when the end comes into view, a spinner while it loads, the empty view), `ItemRail`, `CategoryTile` + `CategoryImage` (the line icon when the photo fails), `StatusView`, `EmptyState`, `Toast` (mounted once in `routes/lang.tsx`; errors `role="alert"`, the rest `status`; above the bottom bar on a phone, bottom centre on a computer), `ui/Sheet` (the browser's `<dialog>` with `showModal`, Esc and the close button close it, a press on the dim page too, focus back to the opener; a bottom sheet on a phone, centred `max-w-md` from 1024 px; `data-autofocus` marks what gets the focus), `ConfirmDialog` (with a new `danger` look for `Button`, the red of the app's destructive alert), `ReadMoreText` (`line-clamp-5`, the link only when the text is longer, measured after layout), `UnreadBadge` (99+, nothing at 0, the sentence for screen readers), `ReconnectingBanner`, `PickerSheet` + `PickerBox` (the list box both pickers use: ↓ ↑ Enter, `aria-activedescendant` while the search keeps the focus), `SearchablePicker` (the app's Arabic-friendly search, "Use …", "Not specified"), `CityPicker` (grouped by governorate, "Governorate / Area"; **without the app's "use my current location" row**: the security headers allow the location on checkout only, W0.6, so it comes with W5.4), `BackButton` (back in this tab, or home when opened from a link), `PageHeader` (the white bar on a phone, a plain row with the page's h1 from 1024 px). `hooks/useLang.ts` adds `useLocalized()`; `features/favorites/hooks.ts` has `useIsFavorite`, `useToggleFavorite` with the app's toasts. `src/test/render.tsx` gives each test its own query cache. `components/kit2.test.tsx` 27 tests: Esc closes a sheet and the focus goes back to its button (fails with the focus line taken out); the close button; ↓ ↑ Enter in both pickers, the marked row for screen readers, typed and cleared choices, "اربد" finds "إربد"; a guest's heart gives the app's toast and saves nothing, signed in it saves and unsaves; the card is one link with the heart outside it; an auction ends; the warranty; the grid's columns and Show more; the rail; the tile's fallback icon; StatusView; EmptyState; Toast roles, press and timing; ConfirmDialog; ReadMoreText long and short; UnreadBadge; ReconnectingBanner; BackButton; PageHeader. **Found and fixed while testing:** the picker's search box took the focus (React's `autoFocus`) before the sheet noted what opened it, and the browser's `showModal()` then moves the focus to the first button anyway. Typecheck, 161 unit tests and the build pass with and without `frontend/node_modules`; lint; 29 browser tests.

#### W2.8 ✅ The kit page
🤖 · Needs: W2.3, W2.7
- **What:** `/dev/kit`, in development only: every piece from W2.6 and W2.7 in every state, in Arabic and English, each next to the same piece in the app's screenshot (`figma-prototype/screenshots`).
- **Done when:** Playwright on the development server: the page loads with no console error in the four views; the grid shows 2, 3, 4 and 5 columns at 390, 700, 1100 and 1300 px; a sheet is a bottom sheet at 390 px and a centred window at 1280 px; the built site answers 404 on `/dev/kit` (a test).
- **Result (2026-12-01):** `routes/dev-kit.tsx` at `/dev/kit/ar` and `/dev/kit/en` (no language = Arabic): 15 sections with every W2.6 and W2.7 piece in its states (all 48 icons, sizes, the filled heart, both chevrons; the logo; text, prices, countdowns in minutes, hours, days and ended; spinners and StatusView; buttons in every look, size, loading, disabled, as a link; every TextField kind; Select sizes and disabled, both pickers with sample cities; chips, badges, every condition; ReadMoreText long and short; 8 sample cards in a ProductGrid with Show more; rails and tiles; EmptyState and the three toasts; a Sheet with its footer and a ConfirmDialog; UnreadBadge, ReconnectingBanner; BackButton, PageHeader), each beside the app's screenshot of the same screen. **The screenshots aren't in the repository:** they're in `DesktopSahlaigma-prototypescreenshots` (the plan said `figma-prototype/screenshots`), so the loader finds them on this PC and the development server serves them (`vite.config.ts` allows that folder); elsewhere the page says they aren't there. **Development only:** `routes.ts` registers it only when `NODE_ENV` isn't `production` (checked: it's `production` in a build and in `react-router typegen`, so the page types itself), and its loader refuses in a build too; a production build holds none of its code (only its three words, in the shared word file). `e2e/run.cjs` tells the specs `E2E_DEV`. `e2e/kit.spec.ts`: on the development server (`npm run e2e -- --dev kit`), the page starts with no console error in the four views with its 15 sections and the app's screenshot loaded; the grid has 2, 3, 4 and 5 columns at 390, 700, 1100 and 1300 px; the sheet is 390 px wide on the bottom edge at 390 px and a centred 448 px window at 1280 px, and Esc gives the focus back; on a build, `/dev/kit/ar|en` answers 404. Screenshots of the four views in `e2e/shots/W2.8-kit-*.png` for W2.9. Typecheck, lint, unit tests, build.

#### W2.9 ✅ 👤 The owner looks at the kit
👥 · Needs: W2.8
- **What:** Claude sends screenshots of the kit page (phone and computer, both languages) beside the app; the owner opens it too (`npm run dev` in `web-app`, then http://localhost:5175/dev/kit) and says yes or what to change.
- **Done when:** the owner's yes, dated here.
- **Done 2026-12-01:** the owner's yes, after the four looks below.
- **2026-12-01, first look:** the "In the app" pictures were the old Figma prototype's ("Join Sahla", a green S). Replaced by screenshots of the real app taken on the emulator, in `docs/app-screens` (19 screens × 2 languages, all but checkout, order tracking and the courier, which the app keeps out of screenshots on purpose; the list and the app problems they show are in its README). The kit's own logo and icons were already the app's. The development database's demo accounts were still the Sahla ones (`ahmad@sahla.jo`, password `sahla1234`): renamed to the `@madmoondeals.com` emails with `madmoon1234`, as HOW_TO_RUN.txt says.
- **2026-12-01, second look:** the owner wants real things, not made-up ones. The kit's loader now reads the real catalog from the API (`getCategories`, `getCities`, the first page of `searchListings`): the 8 real categories with their photos, real listings in the grid and rails ("Show more" pages through the real catalog), a real seller's description; only the countdown states stay computed. **Found:** the owner's `backend/.env` had no `WEB_ORIGIN`, so every browser call from http://localhost:5175 failed CORS (signing in, "Show more"); the e2e runner sets it, so no test saw it. Added `WEB_ORIGIN=http://localhost:5175` there and a line in HOW_TO_RUN.txt.
- **2026-12-01, third look:** "the icons are fake". The app's 48 icons were swapped for Lucide's, then put back (the owner's choice, once the real point was clear, below): the app's icon file and the website's copy are as before.
- **2026-12-01, fourth look (what the owner meant all along):** the app shows each category as its **photo**; the kit showed the categories' line icons (Smartphone, Laptop, Car, Sofa, Refrigerator, Shirt, Baby, Dumbbell), which the app only draws when a photo fails. The kit's Icon section now shows the 8 real categories with their photos (`CategoryImage`), then only the 36 icons the app shows: not the category stand-ins, nor Sneaker, Gamepad, Watch, Grid, which no screen of the app uses.

### W3. Browse, public and found by Google ⬜ 🤖

#### W3.1 ✅ The frame: headers, bottom bar, menu, footer
🤖 · Needs: W2.4, W2.7
- **What:** DESIGN.md §3. On a phone: each page's own header like the app, the bottom bar (Home · Auctions · Sell · Chats · Account) on the main pages, the side menu from the start edge. On a computer (1024 px and wider): one top bar (logo, search, Auctions, Certified Refurbished, Sell, Chats with the unread count, the bell, Saved with its count, the account button that opens the same side menu, the language switch) and a footer (terms, privacy, the support email, the language). A thin loading bar while the next page is on its way; "skip to content"; the new page's heading takes the focus after a move; the language switch keeps the page and its filters. It replaces the placeholder header in `routes/lang.tsx`.
- **App source:** `components/BottomNav.tsx`, `SidebarMenu.tsx`, `ui/Screen.tsx`, `features/catalog/screens/HomeScreen.tsx` (its header), `features/notifications/NotificationBell.tsx`.
- **Done when:** Playwright: the bottom bar shows on a phone and not on a computer, the top bar the other way round; the menu opens from the right in Arabic and from the left in English and closes with Esc; the language switch on `/ar/c/mobiles?sort=price_asc` lands on `/en/c/mobiles?sort=price_asc`; Tab reaches every link in order with a visible ring; screenshots in the four views next to the app's `01-home` and `02-sidebar`.
- **Result (2026-12-05):** `routes/lang.tsx` is the frame (skip link → the computer's top bar → Home's phone header → `<main id="main">` → footer → the phone's bottom bar → side menu → toast), decided from the address alone by `lib/frame.ts` (unit-tested); pieces in `components/frame/` (TopBar with the search field that puts `q` in the address, HomeHeader with the greeting `h1`, sr-only from 1024 px, BottomNav, SidebarMenu on `<dialog>` sliding from the start edge, Footer, LoadingBar after 150 ms, SkipLink, LanguagePill, NotificationBell, SavedLink, AccountButton, ErrorView). The footer's support email is the API's own (`GET /legal`, read once by the frame's loader; left out if the API is slow). Frame hooks with the app's names and keys: `useChatThreads`/`totalUnread` (`features/offers/hooks.ts`), `useInbox`/`useUnreadNotifications` (`features/notifications/hooks.ts`), never asked for a guest or a courier. A page's loader error shows inside the frame (`lang.tsx` ErrorBoundary); `/en/no-such-page` now shows the 404 in English (the root read the language from the route only). Checks: typecheck, lint, 184 unit tests (13 new for the pieces, 13 for `lib/frame.ts`), build, `frame.spec.ts` 50 passed + 2 skipped (the search field is a computer's) in the four views, the whole suite 75 passed with 4 expected failures (the old `home.spec.ts` first test: two `h1`s match "Madmoon Deals" until W3.2). The signed-in frame tests sign up a new customer each (the demo log-in is limited to 10 in 15 minutes and the other specs use them). Fails without it: with `useFocusHeadingAfterMove` taken out of `lang.tsx` the "heading takes the focus" test failed in all four views, and passed again restored. Screenshots `e2e/shots/W3.1-home-*` and `W3.1-sidebar-*` beside `01-home` and `02-sidebar`: the header (menu, mark, greeting, Saved, language pill), the bottom bar with the raised Sell and the menu (summary, the app's rows, sign in) match; differences: a guest's greeting is cut with "…" on a phone in Arabic (the app's one line), the menu has a close button for keyboards and screen readers, the home body is still W2's placeholder (W3.2).

#### W3.2 ✅ Home and the Certified Refurbished store
🤖 · Needs: W3.1
- **What:** DESIGN.md §6.1 and §6.4. Home: search, the categories, the refurbished banner, recently viewed (this browser), the soonest-ending live auction. The store: its intro, brands, types and grid. Rendered on the server; the parts that depend on the visitor (the greeting, recently viewed) fill in after the page starts without moving it.
- **App source:** `features/catalog/screens/HomeScreen.tsx`, `RefurbishedScreen.tsx`, `components/ItemRail.tsx`, `CategoryImage.tsx`.
- **API:** `GET /categories`, `GET /categories/filters`, `GET /listings` (`format=auction&sort=ending_soon`; `refurbished=true&sort=price_asc`; `ids=…`).
- **Done when:** Playwright: both pages show real listings with JavaScript off; a category tile opens its category; a listing opened before shows in recently viewed; the layout moves less than 0.1 once the page starts (measured in the test); screenshots next to `01-home` and `07-refurbished`. `routes/home.tsx`'s placeholder is gone.
- **Result (2026-12-05):** `routes/home.tsx` (the placeholder is gone) renders `features/catalog/HomePage.tsx`: the search pill (phone only, to Search), the 8 category tiles as links (4 in a row, 8 from 1024 px), `components/RefurbishedBanner` (hidden while the store is empty), Recently viewed (`useHistoryStore` + `useItemsByIds`, after the page starts) and `components/LiveAuctionCard` (the soonest-ending auction, Bid now opens it); banner and auction side by side on a computer, recently viewed under them. No header, greeting or h1: those are the frame's (W3.1). The loader (`home.ts`) reads categories, the store cheapest-first and the auctions ending soonest at once and seeds the cache; Home is indexed. **The store** `/ar/refurbished?types=…&brands=…` (`routes/refurbished.tsx`, `RefurbishedPage.tsx`, `refurbished.ts`): the app's header with the tagline (`components/RefurbishedHeader`, as PageHeader has no tagline), type chips, the three promises, Shop by brand, the count and the grid with Show more; the choices are plain address parameters the page reads itself (a choice pushes; the browser asks the API, the old results dimmed meanwhile; `shouldRevalidate` keeps the website's server out of it); empty view with Clear filters. **Not built:** Filters, Sort and the computer's filters panel (W3.3's listing browser; a later task may put it in the store). Unit tests `home.test.ts`, `refurbished.test.ts` (address both ways, query, facets, loaders). `e2e/home.spec.ts` (rewritten) and `e2e/refurbished.spec.ts`, four views: both pages with JavaScript off; tiles open their category; recently viewed newest first with the layout shift measured below 0.1; nothing asked twice when the page starts; robots indexed; a brand changes address and results, reload keeps them, Back undoes; type chips; the empty view; the banner opens the store. **Fails without it:** with Recently viewed taken out of HomePage, its test fails in all four views (0 cards, 2 expected). Typecheck, lint, 171 unit tests, build; my specs 44/44. **Whole suite 64 passed, 5 failed, 15 skipped:** the 5 (frame's language switch ×4, live ×1) open Home and fail only because the built site's `img-src 'self' https: data: blob:` (`security.ts`) blocks the category photos from the http test API (`/static/categories/*.jpg`); my specs allow just those messages (`e2e/support/home.ts`). Fix for the orchestrator: add the API's origin to img-src. Same reason the tiles show a broken picture, not the icon, in the test shots (the SSR image fails before `CategoryImage`'s onError is attached). **Screenshots** `e2e/shots/W3.2-*`: the store matches `07-refurbished` (header, chips, promises, brands, count, cards); Home matches `01-home` below the header (pill, tiles, banner, recently viewed, Live Auctions card), except the category photos (above) and the frame (W3.1).

#### W3.3 ✅ Categories, search and filters
🤖 · Needs: W3.1
- **What:** DESIGN.md §6.2 and §6.3. The shared listing browser: All · Buy now · Auctions tabs with counts, the Refurbished switch, type chips, Filters and Sort, removable chips for each choice, "Shop by brand", the grid with "Show more". Every choice is in the address (PATTERNS.md §3), so a filtered page can be shared and Back undoes a choice. On a phone, the filters bottom sheet with "Show N results"; on a computer, the same filters in a side panel that applies each change at once. Search: the field, recent searches and category shortcuts while it's empty, results as you type (with the app's pause).
- **App source:** `components/ListingBrowser.tsx`, `FilterSheet.tsx`, `features/catalog/screens/CategoryScreen.tsx`, `SearchScreen.tsx`, `features/catalog/browseStore.ts`, `lib/browsing.ts`.
- **API:** `GET /listings` (all its query fields), `GET /categories/filters`, `GET /cities`.
- **Done when:** a unit test turns filters into an address and back, both ways; Playwright: choosing a brand changes the address and the results, reloading that address gives the same results, Back undoes it; a minimum price above the maximum shows the app's message; "Show more" loads the next page; screenshots next to `03-search`, `04-search-results`, `08-category` and `09-filter-sheet`.
- **Result (2026-12-05):** `lib/browseParams.ts` turns the app's `BrowseState` into the API's parameter names and back (prices in JOD, defaults left out, unknown values and a min-above-max range dropped) and builds the `ListingQuery` (`browseQuery`: a fixed category, the store, auctions only), 13 unit tests. `components/ListingBrowser.tsx` (the app's, reusable by W3.5 and the store: `auctionOnly`, `searchable`, `refurbishedOnly`, `quickTypes`, `quickBrands`, `showCategories`) reads every choice from the address and writes it back (a chip, tab or sort pushes; typing replaces), with `FilterSheet.tsx` on a phone (draft, "Show N results" counted by the server after the app's pause) and `FiltersPanel.tsx` from 1024 px (each change at once, prices after the pause and only when valid). `/ar/c/<id>` (indexed, unknown id 404) and `/ar/search` (*noindex*; the phone header's field puts `q` in the address with `replace`, hidden from 1024 px; recent searches and category shortcuts while empty) render on the server for the address; the old results stay dimmed while new ones load. `hooks/useDebouncedValue.ts` is a copy of the app's, kept equal by a test; `categoryFiltersQuery` appended to `features/catalog/hooks.ts`. **Left out:** "Near me" (the security headers allow the location on checkout only). `e2e/browse.spec.ts`: 24 passed, 4 skipped (the typing test is phone-only, the computer's search test computer-only); whole suite 57 passed, 19 skipped. `session.spec.ts` lets the blocked category photos through on its every-address test (the test API serves them over http, which the site's policy blocks; W3.2 does the same in its spec). **Fails without it:** `add('brands', …)` commented out in `browseParams.ts` → 3 unit tests fail; `useBrowseAddress` not writing the address → the brand and price tests fail; restored with `git checkout`, all pass. **Screenshots** (`e2e/shots/W3.3-*`) beside `03-search`, `04-search-results`, `08-category`, `09-filter-sheet`: the same header, tabs with counts, the Refurbished switch, Filters + Sort, the results line, the cards and the sheet's sections and "Show N results"; differences: the placeholder frame above (W3.1), and the category photos show as broken images in the tests (the http photos are blocked before the page starts, so `CategoryImage's` fallback never runs; on the real https site they load).

#### W3.4 ✅ The listing page
🤖 · Needs: W3.1
- **What:** DESIGN.md §6.6. The photos (the big one, the others to choose from), reserved or sold, title, price, condition and place, the brand's guarantee (certified refurbished), the shop's test report (opens in a window), brand and model, buyer protection and delivery, the seller, the description (Read more), Report, similar items. Make an offer and Pay now (a guest signs in and comes back), Save, Share (the phone's share sheet, or copy the link). Your own listing: Edit or My sales; reserved or sold: "not available". Opening it counts a view and adds it to recently viewed. On a phone, like the app: the photo full width with floating buttons and the buy bar fixed at the bottom. On a computer: the photos on one side, everything else in a column beside them, with the buy buttons in that column.
- **App source:** `features/catalog/screens/ProductScreen.tsx`, `hooks/useSimilarItems.ts`, `hooks/useOpenItem.ts`, `components/ReadMoreText.tsx`.
- **API:** `GET /listings/:id`, `POST /listings/:id/views` (from the browser), `GET /listings` (similar items).
- **Done when:** Playwright: a guest's Pay now goes to sign-in with `next` set to this page; a guest's Save shows the app's toast; the test report opens and closes with Esc; a sold listing shows "not available" and no buy buttons; an unknown id gives a real 404 page; screenshots next to `10-product` and `11-product-refurbished`.
- **Result (2026-12-05):** `routes/listing.tsx` (its line in `routes.ts`): the loader reads the listing on the server (`loadPublic`: unknown or withdrawn → a real 404, the error page with `web.notFound` and `web.goHome`), `Cache-Control: no-cache`, the title `<listing> | Madmoon Deals`, *noindex* for reserved, sold and auctions (W3.6 adds the rest of the head). **An auction at the same address shows the "coming soon" content, status 200, *noindex*, until W3.5.** `features/catalog/ListingPage.tsx` copies ProductScreen: the photo full width with the floating back, share and save buttons on a phone, the thumbnails (press, and the arrow keys in the reading direction), status, the `h1`, the price, condition and place, the brand's guarantee, the shop's test report (a card that opens the kit's `Sheet`; Esc closes it, the focus goes back), brand and model, buyer protection and delivery, the seller with Chat, the description with Read more, Report, similar items; your own listing: Edit or My sales; reserved or sold: the badge and "not available", no buy buttons. A guest's Make an offer, Pay now and Chat go to sign-in with `next` = this listing (DESIGN.md §6.6). Share: the browser's share sheet, else the link copied with a toast (`web.listing.linkCopied`). On a phone the buy bar is fixed at the bottom (88 px, under the frame's 96); on a computer 12 columns, the details in 5 staying in view (`lg:sticky lg:top-20`). Opening it calls `addRecentItem` and `POST /listings/:id/views` (`recordView`, appended to `features/catalog/api.ts`). `features/catalog/similar.ts`: the app's `useSimilarItems` (the app's file imports its React Native data layer). Pieces in `features/catalog/components/`: ListingGallery, ShareSaveButtons, BuyBar, SellerCard, TestReportSheet, RefurbishedGuarantee. **The report's photo** comes from the API's own address; the test API is plain http and the built site's policy (`img-src 'self' https:`) blocks it there, so `listing.spec.ts` allows only that photo's two messages (`blockedReportPhoto` in `e2e/support/listing.ts`), and **`session.spec.ts`'s "every address answers" fails in the four views on `listing/mobiles-0` for the same reason until the merge adds the API's origin to `img-src`** (the orchestrator's plan). Tests: `ListingPage.test.tsx` (13: the states, the guest's links, Edit and My sales, thumbnails and arrows in Arabic, the report window, the guarantee, noindex, similar items' queries); `e2e/listing.spec.ts` (12 × 4 views: server-rendered and indexed, the view counted and the id in the kept history, the phone's bar ≤ 96 px at the bottom and the computer's column, a guest's Pay now → sign-in with `next`, signed in → checkout, a guest's Save toast, the report opens and closes with Esc, the guarantee, reserved and sold (made for real through the API: paid, then delivered by the demo courier; `e2e/support/listing.ts`), your own listing, an unknown id 404, an auction coming soon). The API allows 10 sign-ins per email per 15 minutes, and the other specs already use the demo buyer's, so these sign in as demo sellers. Fails without it: with `next` set to the checkout address instead of the listing, the unit test and the guest Pay-now spec fail (4 views); with `addRecentItem` taken out, the "counted and remembered" spec fails (4 views); both pass again restored. Screenshots `e2e/shots/W3.4-listing-*` beside `10-product` and `11-product-refurbished`: the same order, sizes and colours (photo with floating buttons, the thumbnail over its edge, title, green price, the condition and place cards, the espresso guarantee box, the outlined Make an offer and the green Pay now); the test's photos are blank squares (the specs answer the photo site). Typecheck, lint, 174 unit tests, build; the listing spec 48 passed; the whole suite 77 passed, 4 failed (that session test), 15 skipped as before. The phone screenshots hide the fixed bar so it covers nothing.

#### W3.5 ⬜ Auctions, live
🤖 · Needs: W3.3, W2.5
- **What:** DESIGN.md §6.5 and §6.7. The Auctions page (an auctions-only browser with its own search, the "Live" badge) and an auction listing's public view: photos, the countdown, the current bid, the step, the bids so far, similar items, all updating live without signing in. The countdown ticks without redrawing the page; a later end time shows when a late bid moves it. Signed in: the "won, waiting for payment" list. Placing bids is W5.3.
- **App source:** `features/auctions/screens/AuctionsScreen.tsx`, `AuctionBiddingScreen.tsx` (its public part), `WonAuctions.tsx`, `components/TimeLeft.tsx`.
- **API:** `GET /listings?format=auction`, `GET /listings/:id`, `GET /listings/:id/bids`, `GET /v1/listings/:id/live`, `GET /me/auctions-won`.
- **Done when:** Playwright: a bid placed through the API shows on an open auction page within 2 seconds, without reloading, in the price and the list; at the end the countdown says the auction ended; screenshots next to `05-auctions`, `06-auctions-filter` and the top of `12-auction-bidding`.

#### W3.6 ⬜ What Google and WhatsApp read
🤖 · Needs: W3.2–W3.5, W1.6
- **What:** PATTERNS.md §10. The site’s own address comes from `PUBLIC_SITE_URL` (default `http://localhost:5175`). Each public page's title and description; Open Graph and Twitter tags (a listing: its first photo, title and price); `canonical`; both languages linked (`hreflang` ar, en, and x-default → ar); Product data (JSON-LD) on listings; `sitemap.xml` from W1.6 (both languages) and `robots.txt` (signed-in pages left out); *noindex* on signed-in pages, searches, and reserved and sold listings; a withdrawn listing is a 404 page with search and the home link.
- **Done when:** unit tests for `seo()` and the JSON-LD (a `<` in a title can't break out of the script); Playwright reads a listing's head in both languages; the sitemap parses as XML, every address in it is absolute, both languages are there and a new listing shows up in it. (WhatsApp's own preview is checked once the site has a public address: W9.3.)

#### W3.7 ✅ Terms and privacy
🤖 · Needs: W3.1
- **What:** LegalScreen on the web: `/ar/legal/terms` and `/ar/legal/privacy`, from `@app/legal` (the same text and the same `LEGAL_VERSION`), rendered on the server, linked from the footer, the side menu and sign-up.
- **Done when:** Playwright: both pages in both languages show the version line and every section heading; a unit test fails if a section goes missing from the page.
- **Result (2026-12-05):** `routes/legal.tsx` at `/:lang/legal/:doc`: `terms` and `privacy` only, anything else (`TERMS`, `sanad`, `constructor`…) a real 404 with `web.notFound` and `web.goHome`; rendered on the server, indexed, `Cache-Control: no-cache` (the nonce), the title `<document> | Madmoon Deals`. `features/legal/LegalPage.tsx` is the app's LegalScreen: a white page, `PageHeader` with its line and the back button, the version line (the app's `legal.version` words, the date kept left to right), each section's `h2` and text (line breaks kept), a `max-w-3xl` column on a computer. Text, titles and `LEGAL_VERSION` come from `@app/legal` only; no new words (`web.legal` not needed). The footer, side menu and sign-up links are W3.1's and W4.1's. `LegalPage.test.tsx` (8 tests): one `h1`, the version line, every section in the app's order with its own text, both languages; with one section dropped from the page, 4 fail. `e2e/legal.spec.ts` (5 tests × 4 views = 20): both documents in both languages show the version line and every section heading, not noindex; with JavaScript off every section's text arrives from the server; unknown documents are 404; the back button is 44 px and goes home; with the route pointed back at "coming soon", all 5 fail. No app screenshot of this screen in `docs/app-screens`: the shots `e2e/shots/W3.7-*.png` match the app's code and its other white pages (`13-saved`: the white bar, the line, the chevron). Typecheck, lint, 169 unit tests, build; the whole browser suite 53 passed, 15 skipped (the development-only kit).

#### W3.8 ⬜ 👤 The owner looks at browsing
👥 · Needs: W3.1–W3.7
- **What:** Claude sends screenshots of Home, a category with filters, a listing and an auction (phone and computer, both languages); the owner tries it with `npm run dev` in `backend` and in `web-app`.
- **Done when:** the owner's yes, dated here.

### W4. Accounts ⬜ 🤖

#### W4.1 ✅ Sign up, log in, forgot password
🤖 · Needs: W2.4, W3.1
- **What:** DESIGN.md §6.9. The choice (Email; Google from W4.2; Apple from W4.3; "verify with your national ID" from W7.3); email sign-up (name, email, password → the emailed 6-digit code → the account), log-in, log-out; forgot password (email → code + new password → signed in; it never says whether an email has an account). The terms note with its links, the common-password check (`lib/commonPasswords.ts`), then back to `next`. The answers carry the user and no token (W1.2).
- **App source:** `features/auth/screens/AuthScreen.tsx`, `EmailAuthScreen.tsx`, `ResetPasswordScreen.tsx`, `hooks/useFieldError.ts`, `features/legal/TermsNote.tsx`.
- **API:** `POST /auth/send-otp`, `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /me`.
- **Done when:** Playwright with the test code: sign up from a listing's Pay now → signed in → back on that listing; log out → a private page sends to sign-in; a wrong password and `RATE_LIMITED` show the app's messages; the password reset signs in; screenshots next to `14-auth` and `15-email-auth`.
- **Result (2026-12-05):** `routes/sign-in.tsx`, `email.tsx` and `reset-password.tsx` (no loader, *noindex*, open to guests) render `features/auth/`: `AuthPage` (the app's AuthScreen: the logo, `screens.auth`, Email, the terms note; Google, Apple and the national ID have their places marked and show nothing until W4.2, W4.3, W7.3), `EmailAuthPage` (log-in, or sign-up → the emailed code → the account; `?mode=` follows the switch; the trust row; `autocomplete` name, email, new-password, current-password, one-time-code; Enter sends; the first wrong field focused) and `ResetPasswordPage` (email → code + new password → signed in, the same words whether or not the email has an account; the log-in page hands it the email and `next`). `api.ts` (send-otp, signup with `acceptTerms`, login, forgot, reset; answers `{ user }`), `hooks.ts` (`useLeaveAuth`: `signIn(user)`, the app's welcome toast, then `safeNext(next)` in place of the sign-in page; someone already signed in goes on, or back past it after Back), `validation.ts` (the app's rules and `@app/lib/commonPasswords`, imported, no copy), `useFieldError.ts` (under its field: a server VALIDATION naming one, a wrong code, a taken email, which takes sign-up back to the email field), `TermsNote.tsx` (links to `urls.legal`). Log-out is the shared `useLogOut` in the side menu. No React Hook Form or Zod (not installed, and no new packages in this run): plain state with the same rules. The kit's `MadmoonLogo` sizes its words with inline styles, which the security policy blocks on a server-rendered page, so `components/AuthLogo.tsx` draws the same logo with classes. No `web.auth` words were needed. `validation.test.ts` + `EmailAuthPage.test.tsx` (13 tests). `e2e/auth.spec.ts` (10 tests × 4 views = 40): sign-up from the Kia's Pay now with the test code → welcome → back on that listing, Pay now now to checkout; log-in with Enter back to `/orders`, log-out from the menu → `/orders` sends to sign-in; a wrong password (`INVALID_CREDENTIALS`) and a mocked 429 (`RATE_LIMITED`) show the app's messages; the reset signs in and goes on to `next`, the old password then refused; an unknown email gets the same answer; signed in, sign-in goes on to `next`; `//evil.example`, `https://evil.example` and `/evil.example` go home, signed in or logging in through the page; a wrong code (`INVALID_CODE`) shows under the code and a taken email (`EMAIL_TAKEN`, the real answer after the code) under the email. With `useLeaveAuth` sending to the home page instead of `next` (commit, edit, `git checkout --`), the sign-up test fails in all 4 views (home, not the listing) and passes again once restored. With `useLeaveAuth` following `next` without `safeNext`, both off-site tests fail in all 4 views (they stay on the email page, or try to leave the site) and pass again once restored. Screenshots `e2e/shots/W4.1-{sign-in,email-login,email-signup,reset}-*.png` match `14-auth` and `15-email-auth` (the logo, title, line, field order and icons, the forgot link at the end, the switch and the trust row under a line); they differ where planned: no Google or Apple buttons yet, the site's footer under the page, placeholders in the kit's regular weight, and on a computer a centred card. Typecheck, lint, 243 unit tests, build; the whole browser suite 237 passed, 23 skipped.

#### W4.2 ⬜ 👥 Google on the web
👥 · Needs: W4.1 · The owner: Google Cloud
- **What:** Google's own "Sign in with Google" button (Google Identity Services) gives an ID token → `POST /auth/google` with `acceptTerms`. The same web client id the API already trusts (`config.googleWebClientId`, `GOOGLE_CLIENT_IDS`). The security headers allow Google's script and window on the sign-in pages only, and `Cross-Origin-Opener-Policy` is loosened there only if Google's window needs it (tested).
- **The owner:** Google Cloud console → APIs & Services → Credentials → the web client → Authorised JavaScript origins: add `http://localhost:5175` now and `https://madmoondeals.com` before launch. Claude writes the steps out when the task starts.
- **Done when:** the owner signs in with a real Google account at localhost; a test checks the headers: Google allowed on the sign-in pages and nowhere else.

#### W4.3 ⏸ Apple on the web
👥 · Needs: the Apple developer account (the same one the app needs)
- **What:** Sign in with Apple on the web needs a Services ID in that account, then the same `POST /auth/apple`.

#### W4.4 ✅ The account page
🤖 · Needs: W4.1
- **What:** DESIGN.md §6.10. Picture (upload), name, city, verification status (→ W7.3), the saved card (in development, the app's test tokens; the real provider's own card fields when D2 is chosen), my listings, blocked people (unblock), a copy of my data (download), delete my account (with the app's `OPEN_ORDERS` message), log out. A guest sees the sign-in prompt. Won auctions waiting for payment, as on the app's Profile.
- **App source:** `features/auth/screens/ProfileScreen.tsx`, `features/auth/hooks/useAccount.ts`, `services/payments/index.ts`.
- **API:** `GET /me`, `PATCH /me`, `POST /me/avatar`, `POST /me/payment-card`, `DELETE /me/payment-card`, `GET /me/listings`, `GET /me/blocked`, `DELETE /me/blocked/:userId`, `GET /me/export`, `DELETE /me`, `GET /me/auctions-won`.
- **Done when:** Playwright: a new name and city are still there after a reload; a picture uploads (a test JPEG); unblock works; the copy of my data downloads as a JSON file; deleting an account with an open order shows `OPEN_ORDERS`, and without one ends the session; screenshot next to `17-profile`.
- **Result (2026-12-05):** `routes/account.tsx` (its line in `routes.ts`; inside `account-only.tsx`, no loader, *noindex*, the title `Profile & Settings | Madmoon Deals`). `features/account/AccountPage.tsx` copies ProfileScreen in a `max-w-2xl` column: the picture with the camera button (the browser's file chooser; JPEG or PNG up to 10 MB checked first, `web.account.photoTooBig`; `POST /me/avatar`), the name, Verified or "Become Verified" → `urls.idVerification` (coming soon until W7.3), **the name** (the app's screen has none: one field and Save, 2 to 60 letters, `validation.nameRequired` under the field; `PATCH /me`), the city (`CityPicker`, saved on choosing), the saved card (the espresso strip with Remove, or the card number field: the number becomes the app's test token `mock_<brand>_<last4>` in the browser, `card.ts`, never sent; a real build has no test cards and says `web.account.cardsSoon` until D2), my listings (Reserved and Sold badges, links to each, a box icon when a photo fails, also before the page started), blocked people (Unblock), Bank account (→ the payout page, coming soon), Download my data (`GET /me/export` saved as `madmoon-my-data.json`), the terms and privacy, Log out (the shared `useLogOut`), Delete account (a `ConfirmDialog`; `OPEN_ORDERS` stays written under the button). Each change answering with the person goes into `setUser` and `['me']`. `useLeaveThen.ts`: log out and the deleted account go Home first and sign out when the page is gone, because signing out while it still shows makes `account-only.tsx` send the person to sign-in (React Router ends a move in a transition). **Left out: won auctions waiting for payment** (W3.5's `WonAuctions`, added after the merge). Tests: `card.test.ts` (4: the same token as the app's tokenizer, never the number, 12 digits); `MyListings.test.tsx` (4: links and Sold, the photo fallback on error and before start, none); `e2e/account.spec.ts` (11 tests, 34 run: name and city after a reload, a picture uploads (a JPEG drawn by the browser) and shows, in the top bar too, unblock, the data downloads as JSON, delete with an open order (paid through the API on the view's own listings: furniture, electronics, fashion, appliances) → `OPEN_ORDERS` and still signed in, without one → Home, signed out, no kept hint, the menu a guest's, `/account` → sign-in; in two views also a too-short name, a GIF refused before uploading, the card saved (only the token sent), kept after a reload and removed, Log out, a guest → sign-in with `next`). Fails without it: with the delete hook signing out at once and the `OPEN_ORDERS` line taken out, both delete tests fail in the four views (8 failed); restored, 34 passed. Screenshots `e2e/shots/W4.4-account-*` beside `17-profile`: the same white header, the round picture with the camera at the end, the red-bordered "Become Verified" card with the green Sanad button, the green section icons, the city box, then the outlined buttons and the red Delete account; added on the web: the name field, the terms links; the test's pictures are blank (the specs answer the photo site), and the card field shows until a card is saved. Typecheck, lint, 239 unit tests, build; the account spec 34 passed, 10 skipped; the whole suite 243 passed, 33 skipped.

#### W4.5 ⬜ The new-terms prompt
🤖 · Needs: W4.1
- **What:** a signed-in customer whose `termsVersion` isn't `LEGAL_VERSION` gets a window that blocks the site until they accept (`POST /me/terms`) or log out. The documents open inside it. Couriers aren't asked.
- **App source:** `features/legal/TermsUpdatePrompt.tsx`.
- **Done when:** Playwright with a user on an old version: the prompt blocks everything behind it, accepting removes it for good, logging out works from it.

### W5. Buying ⬜ 🤖

#### W5.1 ✅ Saved items
🤖 · Needs: W2.4, W3.4 · W-D18
- **What:** DESIGN.md §6.11. The saved grid, or the app's empty state. The heart on cards and on the listing page (signed in only, with the app's toasts). Per browser until W-D18 says otherwise.
- **App source:** `features/favorites/screens/SavedScreen.tsx`, `store.ts`, `hooks/useFavorites.ts`.
- **API:** `GET /listings?ids=…` (reserved and sold ones come back with their status).
- **Done when:** Playwright: save two listings, see them on `/ar/saved` newest first; log out and they're gone; a sold one shows as sold; screenshot next to `13-saved`.
- **Result (2026-12-05):** `routes/saved.tsx` (its line in `routes.ts`, under `account-only`, *noindex*) renders `features/favorites/SavedPage.tsx`, the app's SavedScreen: `PageHeader` with the count at the end (read as `web.saved.count`), the grid (`ProductGrid`, `gap-4`), the app's empty view (`EmptyState`: heart, `saved.emptyTitle`, `saved.emptyBody`, `saved.startBrowsing` → home), `StatusView` for loading and error. Its query `useSavedItems` / `savedItemsQuery` in `features/favorites/hooks.ts`: the app's key (`[...items, 'ids', ids]`) and the existing `searchListings` with `ids=` (so nothing appended to `catalog/api.ts` or `hooks.ts`), asked in parts of 100 (the API's most) side by side, in the order saved; an unsaved card leaves at once (`keepPreviousData`, filtered by the saved ids). `ProductCard` now shows the listing page's Reserved/Sold `Badge` above the title and adds the state to the link's name (no new prop: browse lists only active ones). The heart (`useToggleFavorite`): "please log in" only for a guest; while GET /me hasn't answered (or can't be reached) it saves when the kept hint says someone was signed in here, else does nothing. Saved ids stay per browser (W-D18 open). Tests: `features/favorites/saved.test.tsx` (10: the heart unknown with a hint saves, unknown without one does nothing, a guest gets the toast; nothing saved asks nothing; order and status; parts of 100; empty view; newest first with the count, sold badge, unsave; error and Try again; the card's badges); `e2e/saved.spec.ts` (fresh customers through the API): save `kids-0` on its page and `kids-3` on its card in a search by its exact title (so new Kids listings can't push it away) → `/saved` shows `kids-3`, `kids-0` with the count 2, unsaving removes one and it stays off after a reload (4 views); log out from the menu → the count goes, a guest is sent to sign-in, the next customer in the browser sees the empty view (4 views); `kids-2` saved then sold through the API (a new buyer, the admin, the demo courier: `e2e/support/saved.ts`) shows Sold (phone-ar, computer-en). Fails without it: with the route line back on `soon` the spec fails 10 of 10; with the card's badge taken out the sold test fails in both views; with the heart's old rule the unknown-with-hint test fails. Screenshots `e2e/shots/W5.1-saved*-*.png` beside `13-saved`: the empty view matches the app's (header with back and title, heart in the pink circle, title, line, green button, centred); the app's screenshot has no filled grid to compare. Website: typecheck, lint, 241 unit tests, build, saved spec 10 passed and 2 skipped, whole suite 219 passed and 25 skipped (4 views).

#### W5.2 ⬜ Offers and chats, live
🤖 · Needs: W2.5, W4.1
- **What:** DESIGN.md §6.8 and §6.12. Make an offer: the amount in JOD, the breakdown (`calculateCheckoutBreakdown`), send. Chats: the conversations with unread counts; a conversation with its messages, the offer cards and the buttons that follow the turn (the seller accepts, counters or rejects; the buyer accepts or rejects a counter; only the buyer checks out); read marks; report and block from the conversation's menu. Live through W2.5; the unread total on the Chats link everywhere. On a phone, the list, then the conversation; on a computer, both side by side.
- **App source:** `features/offers/screens/MakeOfferScreen.tsx`, `ChatsScreen.tsx`, `hooks/useNegotiation.ts`.
- **API:** `POST /listings/:id/offers`, `GET /offers/:id`, `POST /offers/:id/respond`, `GET /chats`, `GET /chats/:id/messages`, `POST /chats/:id/messages`, `POST /chats/:id/read`, `POST /me/blocked`.
- **Done when:** Playwright with two browsers (buyer and seller): an offer, a counter and an accept, each seen by the other side live, without reloading; the unread count goes up and clears; a blocked person's conversation goes; screenshots next to `19-make-offer` and `20-chat`.

#### W5.3 ⬜ Bidding, live
🤖 · Needs: W3.5, W4.1
- **What:** DESIGN.md §6.7. The rest of the auction page: +5, +10 and +25 JOD buttons, your own amount (at least the current bid + the step), Place bid, winning or outbid, the notice when a late bid moves the end; no bidding on your own auction; once it ends, the winner sees Pay → checkout.
- **App source:** `features/auctions/screens/AuctionBiddingScreen.tsx`, `hooks/useLiveAuction.ts`.
- **API:** `POST /listings/:id/bids`, `GET /listings/:id/bids`, `GET /me/auctions-won`.
- **Done when:** Playwright with two bidders: each sees the other's bid live; a bid that's too low shows the app's message; a bid in the last 45 seconds moves the end on both screens; the winner reaches checkout at the winning price; screenshot next to `12-auction-bidding`.

#### W5.4 ⬜ Checkout
🤖 · Needs: W5.3, W4.4
- **What:** DESIGN.md §6.13. The item, the breakdown (`calculateCheckoutBreakdown`), the delivery details (remembered in this browser for next time; the first time, "use my location" → the browser asks → the nearest area and the street from `/geocode/reverse`, still editable), the card (saved, or a new one as in W4.4), Pay → the bank's page → back on the order's page (W1.5). The price comes from the listing, an accepted offer (`?offer=`) or a won auction. `PAYMENT_DECLINED` and `ITEM_UNAVAILABLE` with the app's messages.
- **App source:** `features/checkout/screens/CheckoutScreen.tsx`, `LocationPrompt.tsx`, `hooks/useDeliveryLocation.ts`, `hooks/useOrders.ts`, `lib/money.ts`, `lib/places.ts`.
- **API:** `GET /cities`, `GET /geocode/reverse`, `POST /orders`, `POST /orders/:id/pay`, `GET /orders/:id`.
- **Done when:** Playwright with the fake payments: pay for a fixed-price listing, the fake bank approves, the order page shows the PIN; declined shows the app's message and the order can be paid again; an accepted offer's price is the one charged; a faked location fills the area; screenshot next to `21-checkout`.

#### W5.5 ⬜ My orders
🤖 · Needs: W5.4
- **What:** DESIGN.md §6.14. The orders, each with its number and the escrow steps; the PIN while the money is held; "open the bank's page again" while it waits for the card check; cancel before pickup (with a reason); "a problem with the item" at the door instead of the PIN; why a delivery failed; support from an order. After the bank, `?payment=` shows the result once.
- **App source:** `features/orders/screens/OrderTrackingScreen.tsx`, `OrderProblemScreen.tsx`, `lib/deliveryProblems.ts`.
- **API:** `GET /me/orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, `POST /orders/:id/problem`.
- **Done when:** Playwright: cancel before pickup with a reason → refunded; a problem at the door → the problem state; courier steps made through the API (picked up; delivered with the PIN) show on the open page with its 15-second refresh; screenshot next to `22-order-tracking`.

### W6. Selling ⬜ 🤖

#### W6.1 ✅ The sell form
🤖 · Needs: W4.1
- **What:** DESIGN.md §6.15. Photos first (drop them on the box or choose them; the first is the cover; reorder; remove; each uploads as soon as it's added, with progress; JPEG, PNG or WebP), title, category → type → brand → model (searchable lists), condition, description (10 words or more, `lib/listing.ts`), the place and pickup details (remembered from the last listing, like the app), fixed price or auction. Publish, then the new listing opens.
- **App source:** `features/listings/screens/AddListingScreen.tsx`, `components/SearchablePicker.tsx`, `CityPicker.tsx`, `lib/listing.ts`.
- **API:** `POST /uploads/listing-photo`, `POST /listings`, `GET /categories/filters`, `GET /cities`.
- **Done when:** Playwright: list an item with three test photos, then find it on its page and in its category; a 9-word description and missing fields show the app's messages before sending; a `VALIDATION` answer from the server lands on the right field (a mocked answer); screenshot next to `18-add-listing`.
- **Result (2026-12-05):** `routes/sell.tsx` (its line in `routes.ts`, inside `account-only.tsx`, *noindex*, no loader) renders `features/sell/SellPage.tsx`, the app's AddListingScreen in the same order and look: photos, title, description (the app's word count and 10-word rule from `@app/lib/listing`), category → type (`Select`), condition (chips), brand → model (`SearchablePicker`; a model fills an empty title), the test report's place for types that need one, the area (`CityPicker`), the pickup (the app's phone and address rules from `@app/lib/delivery`), fixed price or auction (starting bid, step, 1/3/7 days), Publish (`lg`); a centred `max-w-2xl` column on a computer. **Photos** (`components/PhotoBox.tsx`, `hooks.ts` `usePhotoUploads`): drop them on the box or choose them, JPEG/PNG/WebP up to 10 MB checked first, up to 5; each uploads at once (`POST /uploads/listing-photo` through XMLHttpRequest in `api.ts`, for the progress bar; the same headers and `ApiError` codes as `client.ts`); the first is marked Cover; drag a tile or its arrow buttons to reorder; × removes (and stops its upload); a failed one says why (the app's error message) and has Try again. **Publish stays disabled** (greyed, `disabled`) until every part passes the app's rules (DESIGN.md §6.15, the owner's decision of 2026-12-06; the app gets the same fix separately); a line under it says what's still needed (`web.sell.stillNeeded`, the parts by their labels), tied to the button with `aria-describedby` (an additive prop on `Button`, with `Button.test.tsx`). The title's and description's messages show once the field is left (blur), so the app's word count shows while typing; the other fields' once changed or left; the test report's line from the start. A server `VALIDATION` naming fields ("description: …; pickup.phone: …") puts each field's own message on it and focuses the first (`form.ts` `serverProblems`); anything else shows the app's message above Publish. Publish sends `POST /listings`, refreshes `items` and `myListings`, toasts the app's success and opens the new listing (replacing the form in history). The place and pickup are remembered per person in this browser (`madmoon-sell-pickup:<user id>`) and forgotten at log-out. Leaving with unsaved work asks (the browser's own question, and `useBlocker` + the same question inside the site). **Not built here:** the test report's photo and check (W6.2): Phones, the app's first choice, shows the report's title, Required and the app's explanation, and Publish stops with `certificate.missing`; no React Hook Form/Zod (not installed until W4.1; plain state with the app's rules). `TextField` got one additive prop, `autoDirection` (`dir="auto"`, DESIGN.md §5), with `TextField.test.tsx`. Words under `web.sell`. Tests: `form.test.ts` (14), `api.test.ts` (1: an upload answer's status → the code, as `client.ts`), `TextField.test.tsx` (2), `Button.test.tsx` (2); `e2e/sell.spec.ts` (7 tests: the guest to sign-in and the three-photo listing in the four views; the auction, the 9-word and missing-part messages with Publish disabled and nothing sent (Enter in a field doesn't send either; one photo more enables it), the mocked `VALIDATION`, the photo box (progress, a refused file, a mocked 429 then Try again, the 5-photo limit, remove) and the leave question on a phone in Arabic and a computer in English). Fails without it: with `serverProblems` returning nothing, the VALIDATION spec fails (phone-ar, computer-en: no `aria-invalid`); with `disabled={!ready}` taken off Publish, the missing-parts spec fails (both views: `toBeDisabled`, received enabled); each restored with `git checkout`, it passes. Screenshots `e2e/shots/W6.1-sell-*` beside `18-add-listing`: the same order, labels, boxes, chips (Used - Excellent chosen), selects and green Publish; differences: the Add Photo tile is a third of the width on a phone (a grid of three, so each tile's arrow buttons are 44 px), and the drop hint under it is the web's. Typecheck, lint, 250 unit tests, build; the sell spec 18 passed, 10 skipped; the whole suite 227 passed, 33 skipped, 0 failed.

#### W6.2 ⬜ The test report for phones and electronics
🤖 · Needs: W6.1
- **What:** for the types that need one, the photo of a shop's stamped report → the server reads it (`POST /test-certificates`) → it passes for this brand and model, or says why not. Publish waits for a pass.
- **App source:** `features/listings/TestCertificateField.tsx`.
- **Done when:** Playwright against the backend's development reader (`backend/src/modules/certificates/fakeOcr.ts`): a passing report unlocks Publish; one for another model is refused with the server's reason.

#### W6.3 ⬜ Edit, withdraw, my sales, the payout account
🤖 · Needs: W6.1
- **What:** DESIGN.md §6.16 and §6.17. Edit (what can change and when: an auction with bids keeps everything but the pickup) and withdraw (for good). My sales: each sale's delivery steps, why a delivery failed or the buyer cancelled, and the money once delivered. The payout bank account: the IBAN checked by `lib/iban.ts`; a change needs the password, or an emailed code for Google and Apple accounts; payouts wait 24 hours after a change; only the last 4 characters come back.
- **App source:** `features/listings/screens/EditListingScreen.tsx`, `features/orders/screens/MySalesScreen.tsx`, `PayoutAccountScreen.tsx`.
- **API:** `PATCH /listings/:id`, `DELETE /listings/:id`, `GET /me/sales`, `GET /me/payout-account`, `PUT /me/payout-account`, `POST /me/payout-account/code`.
- **Done when:** Playwright: a new price shows on the listing; a withdrawn listing's page is a 404; a wrong IBAN is refused before sending; a saved IBAN shows only its last 4; a sale moves along as courier steps are made through the API.

### W7. Trust and help ⬜ 🤖

#### W7.1 ⬜ Notifications
🤖 · Needs: W2.5, W4.1
- **What:** DESIGN.md §6.18. The inbox, newest first, in the page's language; opening it reads them all; each opens the page its push would open (the app's `services/push/routeForPush.ts`, mapped to website addresses in `lib/urls.ts`); the bell's dot, live.
- **App source:** `features/notifications/NotificationsScreen.tsx`, `NotificationBell.tsx`, `useInbox.ts`.
- **API:** `GET /me/notifications?lang=`, `POST /me/notifications/read`.
- **Done when:** a unit test maps every push type to its page; Playwright: an offer from another account adds a notification and the dot appears live; opening the inbox clears it.

#### W7.2 ⬜ Support chat
🤖 · Needs: W2.5, W4.1
- **What:** DESIGN.md §6.19. The support email and the one conversation with the team, live. From an order, the order number goes with the first message.
- **App source:** `features/support/SupportScreen.tsx`, `services/support.ts`.
- **API:** `GET /support`, `POST /support/messages`.
- **Done when:** Playwright: a message reaches the team (checked through the dashboard's API) and a reply sent with `POST /admin/support/:userId/messages` shows live.

#### W7.3 ⬜ ID verification with Sanad
🤖 · Needs: W1.5, W4.4
- **What:** DESIGN.md §6.10. W-D14. The same consent text as the app (`sanadConsent`), then off to Sanad and back to `/ar/account/id?sanad=…` (W1.5) with the result; "coming soon" while MoDEE hasn't given access (`SANAD_UNAVAILABLE`); the Verified badge wherever the app shows it.
- **App source:** `features/auth/screens/IdVerificationScreen.tsx`.
- **API:** `POST /me/id-verification/sanad`, `GET /me`.
- **Done when:** Playwright with `SANAD_MODE=fake`: consent → the fake Sanad → back verified, with the badge on the account and on the person's listings; with Sanad not set up, "coming soon"; screenshot next to `16-id-verification`.

#### W7.4 ⬜ Couriers
🤖 · Needs: W2.4
- **What:** W-D6. A courier account sees "Drivers use the Madmoon Deals app" on every page except terms, privacy and support, with the app's links; the menu has only the language and log-out.
- **Done when:** Playwright with the seeded courier: any page shows the notice; log-out works.

#### W7.5 ⏸ 👤 The website's Sanad access from MoDEE
👤 · Needs: MoDEE
- **What:** ask MoDEE for the website's Sanad access: the return address on madmoondeals.com, next to the app's.

#### W7.6 ⬜ Report a listing or a person
🤖 · Needs: W4.1
- **What:** DESIGN.md §6.20. Pick a reason, add details if you like, send. Reached from a listing and from a conversation.
- **App source:** `features/safety/screens/ReportScreen.tsx`.
- **API:** `POST /reports`.
- **Done when:** Playwright: a report from a listing reaches the team (checked through the dashboard's API); the "sent" message is the app's.

### W8. Test gates ⬜ 🤖

#### W8.1 ⬜ The whole journey suite
🤖 · Needs: W3–W7
- **What:** the journeys of the phone's Maestro flows 01–13 as Playwright specs (most are written with their tasks): browse, sign up, offer, bid, chat, buy, sell, a problem at the door, the inbox, support, ID. The main journeys in all four views; the others on a phone in Arabic and a computer in English.
- **Done when:** `npm run e2e` passes three times in a row; the list of specs and views is in `docs/INTERNAL_READINESS_PLAN.md`.

#### W8.2 ⬜ Every page, no errors
🤖 · Needs: W3–W7
- **What:** like the dashboard's `check:pages`: every address in §4, signed out and signed in, both languages, phone and computer: no console error, no hydration warning, no failed request (except an expected 401), the right `<title>`.
- **Done when:** `npm run check:pages` in `web-app` passes, and fails on a planted error.

#### W8.3 ⬜ Speed: fonts, words, photos, Lighthouse
🤖 · Needs: W3
- **What:** the fonts as `.woff2`, split into Arabic and Latin parts so a page downloads only what it uses, the two most used preloaded; only the page's language's words sent to the browser; every photo with its size set, the first one fetched first and the rest when they come into view; the JavaScript each page loads checked.
- **Done when:** Lighthouse (mobile, a mid phone on 4G) on Home, a category and a listing: the main content shows in under 2.5 s, the layout moves less than 0.1, SEO and best practices 90 or more, accessibility 90 or more (or only the colour items left, per W-D15). The numbers are recorded here.

#### W8.4 ⬜ Accessibility
🤖 · Needs: W3–W7
- **What:** axe checks inside the Playwright specs; a run through browse → offer → checkout with the keyboard only; a screen-reader pass (NVDA, free, on this PC) on Home, a listing and checkout, in both languages.
- **Done when:** the axe checks find nothing serious or critical; anything else found is fixed or listed here with the reason.

#### W8.5 ⬜ The website's tests on GitHub
🤖 · Needs: W8.1
- **What:** a CI job that runs the Playwright suite against a fresh backend (a PostgreSQL service) on every pull request, next to the `web-app` job from W0.7.
- **Done when:** the job is green on the branch's pull request.

#### W8.6 ⬜ The three-runs gate
🤖 · Needs: W8.1–W8.5
- **What:** the gate in `docs/INTERNAL_READINESS_PLAN.md`, with the website in it: backend e2e, the phone flows, the website suite and `check:attack`, three clean runs.
- **Done when:** the results are recorded in `docs/INTERNAL_READINESS_PLAN.md`.

### W9. Going live ⏸ D4 👥

#### W9.1 ⬜ The website's container
🤖 · Needs: W8
- **What:** `web-app/Dockerfile` like the backend's: the built site on `react-router-serve`, not run as root, a health check; `API_URL` (the API's inside address) and `VITE_API_URL` (its public one).
- **Done when:** the image builds in CI (this PC has no Docker) and the container answers `/ar` with 200.

#### W9.2 ⏸ The address
👥 · Needs: the domain bought, D4
- **What:** madmoondeals.com → the website (www → madmoondeals.com), HTTPS, `WEB_ORIGIN=https://madmoondeals.com` on the API, `API_URL` and `VITE_API_URL` set.

#### W9.3 ⬜ 👤 Google Search Console
👤 · Needs: W9.2
- **What:** the owner adds madmoondeals.com in Search Console and sends the sitemap; Claude writes the steps. Check a listing in Google's rich results test and WhatsApp's preview.

#### W9.4 ⬜ "Open in the app"
🤖 · Needs: W9.6
- **What:** on a phone, a small bar on listing pages: "Open in the Madmoon Deals app" (or get it from the store); it stays closed once dismissed. The app and the website launch together (W-D13), so it's there from day one.

#### W9.5 ⬜ 👥 One launch day
👥 · Needs: everything above
- **What:** the website goes out with the app, after the store review, not before.

#### W9.6 ⬜ 👥 Website links open the app
👥 · Needs: W9.2, the release signing key
- **What:** Android App Links: the website serves `/.well-known/assetlinks.json` with the release key's fingerprint (`docs/RELEASE_SIGNING.md`); the app gets the matching intent filters and React Navigation links for `/ar|en/listing/<id>`, `/c/<category>` and `/auctions`, so a shared link opens the app when it's installed and the website when it isn't. iOS later (the Apple account). This changes the app, so it gets its own Maestro check.

#### W9.7 ⬜ Errors from the website reach the team
🤖 · Needs: W9.1
- **What:** the website's server reports unexpected errors the way the API does (`backend/src/lib/errorReporter.ts`: its own small sender, scrubbed, only when `SENTRY_DSN` is set), and pages send their errors through the website's own server, so no outside script ever runs on a page and the security policy stays strict.
- **Done when:** a planted error arrives in the test project, scrubbed (no ids, no query strings, nobody's data).

#### W9.8 ⬜ 👥 The privacy policy mentions the website
👥 · Needs: the lawyer's review (`frontend/src/legal/index.ts`)
- **What:** the policy names the website's cookie, the browser id and what the website's server logs. A new `LEGAL_VERSION` makes everyone accept again, so it's done once, together with the lawyer's review.

---

## 6. Risks to watch

* **The cookie is new attack surface.** Forged requests from other sites are the main one. W1.3 and W1.7 aren't optional, and they're in `SECURITY_PLAN.md`.
* **One person's data in another's page.** Prevented by design: the server renders without anyone's cookie, and the client refuses anything but public reads there (W0.5). Never add a "signed-in loader".
* **The two front ends drift.** A rule written into a web page and not the backend is a bug. Rules, converters and words are shared from the app (§3), and a new rule goes in the backend with its test.
* **The look drifts.** Every piece names its app source file, and every page task compares its screenshot with the app's (W2.8, PATTERNS.md §13).
* **Pages that differ between the server and the browser** ("hydration" warnings) break quietly. The browser tests fail on any (W2.3), and PATTERNS.md §4 says how to avoid them.
* **Outside scripts weaken the security policy.** Only Google's sign-in (W4.2) and the payment provider's card fields (D2) are ever allowed, each on its own pages.
* **Scrapers.** Listings are public anyway. The pickup phone and address never appear in listing answers. Watch the host's traffic after launch before adding a limit to public reads (and then change W1.8's test on purpose).
* **The flood fence and the website's server.** The API allows 3 000 requests a minute from one address (`app.ts`, F3), and every page the website's server renders comes from its one address. That is about 50 page views a second with a few API calls each: enough at launch. Before a busy day, or when the host's traffic nears it, let the website's server through the fence (a shared secret header from the website's server, or its fixed address) with a test. (Found by W1.8.)
* **Payments.** Nothing on the web changes `BACKEND_REVIEW.md` H1–H9. Real money waits on Part E of `docs/NEXT_STEPS.md`, the same as the app.

---

## 7. The owner's answers

**2026-11-28**

1. Framework: React Router 8 (W-D1).
2. Couriers use the phone only (W-D6).
3. People post and sell from a computer too (W-D7).
4. Copy the app's design: the same colours, logo, spacing and fonts (W-D12).
5. The website and the app are released together (W-D13).
6. The website lists, buys and sells the same as the phone, and people can verify their ID with Sanad on the website too; the owner gets MoDEE's access for the web (W-D14).

W-D3, W-D5, W-D10 and W-D11 follow the recommendation. W-D8 and W-D9 wait on D4 and D2.

**2026-11-30**

7. The owner asked for the whole plan, from the start to the end (design, use, features, code patterns), and for a command that runs the next tasks: `/web-next` (§8).

Still open: W-D15 (small coloured text) and W-D18 (saved items on the account).

---

## 8. Running the plan: what `/web-next` does

The command lives in `C:\Users\mustafa\.claude\skills\web-next\SKILL.md`, so it works from any folder. It follows this routine; change the routine here, not there.

1. **Find the project and check it.** The repo is the folder with `web-app/PLAN.md` (`Desktop\MadmoonDeals\MadmoonDeals` once the folders are renamed, `Desktop\Sahla\Sahla` until then). It must be on `feat/web-app`; if not, stop and ask. Look at `git status`: the owner's own `frontend/android/gradle.properties` line is never committed; anything else uncommitted belongs to the task marked 🔨, so read it before going on.
2. **Pick the task.** The first task in §5, in order, marked 🔨, else ⬜, whose "Needs" are all ✅, skipping 👤 and ⏸ tasks (they're listed for the owner instead). With a task id, that task. With a number, that many tasks.
3. **Read before building:** the task, the DESIGN.md and PATTERNS.md sections it names (all of PATTERNS.md at the start of a session), the app's files it names, and the `docs/API.md` sections for its endpoints.
4. **Build it** the way PATTERNS.md says. Write the test first where possible, and show it fails without the change.
5. **Check it** (PATTERNS.md §13): in `web-app`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; for pages, its Playwright spec (W2.3 on) and the screenshots in the four views beside the app's; for backend work, `npm run typecheck`, `npm test`, the area's `npm run test:api -- <area>`, then the full `npm run test:api`, and `npm run check:attack` for anything about security; for app files, `npm run typecheck`, `npm run lint` and `npm test` in `frontend`. Ask before anything heavy while the emulator is running (CLAUDE.md).
6. **Record it:** here, the task's status ✅ with the date and a short **Result** line (what was built, which test fails without it, the numbers), and the phase table at the top when a phase changes; `SECURITY_PLAN.md` for S items; `docs/API.md` for any API change; `HOW_TO_RUN.txt`, `web-app/README.md` and CLAUDE.md for new commands.
7. **Commit it:** only that task's files (named one by one, never `git add -A`), one commit per task: `feat(web): Wx.y <what it does, in plain words>` (`feat(backend):` for the API, `refactor(app):` for the app's shared files), with the attribution line. Running `/web-next` is the owner asking for these commits.
8. **Go on or stop.** Stop when the phase ends, when the next task is the owner's (👤) or waiting (⏸), when a check fails twice for a reason outside the task, when the task needs a decision this plan doesn't make, or before the session runs out of room (finish and commit the task first, never leave one half done without saying so here).
9. **Tell the owner,** in plain words: what was done (with the commits), which checks ran and passed, what's next, what the owner has to do (step by step, with PowerShell commands), and how many commits aren't pushed yet.
10. **Push only when the owner asks** (`/web-next push`, or saying so): first `npm run check:secrets` in `backend`, then `git push origin feat/web-app`. Never to `main`, never with `--force`.

---

## 9. Changes to this plan

* **2026-12-05, W3.1, W3.2, W3.3, W3.4 and W3.7 built side by side** (`/web-parallel`, batch 1): one sub agent per task in its own worktree from the setup commit `cab8971`, a QA agent per task, then merged onto `feat/web-app` (`7ebb738`, `19e3947`, `f3c190f`, `510b328`, `88f570d`). Two commits beside them: `fca2f54` names the API's address in the pictures policy (`img-src`), so a local http API's photos show (nothing changes on the live https site), and `a2ce618` joins them up (the phone search keeps its focus after a move, a category photo that failed before start-up shows the icon, three tests fitted to the real frame). Checked together: typecheck, lint, 231 unit tests, build, 209 browser tests (23 skipped as planned) and every page in the four views.
* **2026-11-30, rewritten in full.** New: DESIGN.md and PATTERNS.md; decisions W-D15 to W-D21; the phase table; "Done when" for every task; §8 and the `/web-next` command. Changed: a listing's address is `/ar/listing/<id>` (W-D19), and an auction listing shows the auction page at that same address (no separate `/bid` address); won auctions show on the Auctions and Account pages (no `/orders/won` page); the sign-in pages are `/ar/account/sign-in`, `/ar/account/email` and `/ar/account/reset-password`. W2 rebuilt (shared data, browser tests, sign-in, live updates, the kit in two parts, the kit page, the owner's look). Added W1.8, W3.7, W3.8, W4.5, W7.6, W8.4, W8.5, W9.6, W9.7, W9.8. The three-runs gate moved from W8.4 to W8.6.
* **2026-11-28**, first version, with the owner's answers (§7).
