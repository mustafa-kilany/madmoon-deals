# Madmoon Deals web app: the plan

Written 2026-11-28 on branch `feat/web-app`. The customer website at **madmoondeals.com**, on the same API and the same accounts as the phone app. One task = one commit, `feat(web): Wx.y …` (backend tasks: `feat(backend): Wx.y …`).

**Status:** ⬜ to do · 🔨 started · ✅ done · ⏸ waiting on someone else.
**Who:** 👤 the owner · 🤖 Claude · 👥 together.

---

## 1. What it is, and what it isn't

* **Is:** the marketplace in a browser, phone and computer. Browse, search, buy, offer, bid, chat, sell, track orders, support. Arabic first, English second, like the app.
* **Isn't:** the staff dashboard (that stays `admin/` on admin.madmoondeals.com), and it isn't the courier app (drivers stay on the phone, see W-D6).
* **Why build it:** 
  1. Google can't find app screens. A website can, so every listing can turn up in searches.
  2. People in Jordan share links on WhatsApp. A shared listing link should open a page with the photo, title and price, even for someone without the app.
  3. Sellers with many items (refurbished vendors) prefer a keyboard and a big screen.
* **The rule that doesn't change:** the server decides everything. The website only shows and asks. Prices, offers, bids, escrow, PINs, limits and checks are already in the backend. The web app adds no business rules of its own.

---

## 2. Decisions

| # | Question | Options | Recommended | Decided |
|---|---|---|---|---|
| W-D1 | Framework | **React Router 8 in framework mode** (server rendering on Vite) · Next.js · a plain Vite single-page app like `admin/` | **React Router 8.** It renders pages on the server, which Google and WhatsApp previews need. It uses the same Vite and the same router the dashboard already uses, so there's one way of doing things in the repo. It runs as a plain Node server in the same Docker setup as the API. Next.js would also work, but it's a second set of tools to learn. A plain single-page app can't give link previews. | ✅ 2026-11-28 React Router 8 |
| W-D2 | Where the code lives | Same repo, folder `web-app/` · a new repo | **Same repo.** The backend, the dashboard and the shared types are here. One pull request checks the API and the website together. A second repo would copy the types and drift. | ✅ 2026-11-28 |
| W-D3 | How the website stays signed in | **A cookie the browser's JavaScript can't read** (httpOnly, set by the API) · the token in `localStorage` like a phone keychain | **Cookie.** A token in `localStorage` can be stolen by any script that gets onto the page. A browser also can't send an `Authorization` header on a live socket, and `GET /v1/me/live` reads exactly that today. A cookie fixes both. Same `Session` table, so log-out, password reset and account deletion still end it. | |
| W-D4 | Addresses | madmoondeals.com (web) · api. · admin. · cdn. | Already chosen 2026-11-27. The cookie goes on `.madmoondeals.com` so the website and the API share it. | ✅ |
| W-D5 | Language in the address | **`/ar/...` and `/en/...`**, Arabic the default · one address that changes language by setting | **In the address.** Google lists both languages separately, and a shared link opens in the language it was sent in. | |
| W-D6 | Couriers on the web | Phone only · also on the web | **Phone only.** They work on the road with the PIN screen. The website shows a "use the app" page to a courier account. | ✅ 2026-11-28 phone only |
| W-D7 | Selling on the web in the first version | Yes · browse and buy only first | **Yes.** Photos from a computer are easier, and the backend already takes them (`POST /uploads/listing-photo`). | ✅ 2026-11-28 yes: post and sell from a computer |
| W-D8 | Hosting the website | **The same host as the API** (D4), as a second container · Vercel or Cloudflare | **Same host.** One bill, one place for logs. Waits on D4 either way. | ⏸ D4 |
| W-D9 | Payments on the web | Same provider as the app (D2) | Same. The bank's 3-D Secure page is a web page anyway. The fake provider (`PAYMENT_MODE=fake`) works in a browser now. Every item in `BACKEND_REVIEW.md` H1–H9 applies just the same. | ⏸ D2 |
| W-D10 | Styling | **Tailwind 4** with the app's colours and fonts | **Tailwind 4.** The Figma Make prototype (`../figma-prototype`) is already React + Tailwind 4, so its markup copies almost straight across. Colours come from `frontend/src/theme/colors.ts`, fonts Cairo + IBM Plex Sans Arabic from `typography.ts`. | |
| W-D11 | Notifications on the web | The inbox + email first · browser push (Firebase web) later | **Inbox first.** `GET /me/notifications` and the live socket already cover a page that's open. Push to a closed tab can come after launch. | |
| W-D12 | Look on a computer | The owner draws it in Figma · Claude makes three desktop mockups for the owner to approve · copy the app's design | The design only has phone screens. | ✅ 2026-11-28 **copy the app's design**: the same colours, logo, spacing, fonts, corners, shadows, icons and components as the phone app (and its source, the Figma prototype). Wider screens only put more of the same parts side by side (see W2). |
| W-D13 | Launch | The website first · together with the app | | ✅ 2026-11-28 **together**: the website and the app go out at the same time (W9) |
| W-D14 | ID verification (Sanad) | On the web too · in the app only | | ✅ 2026-11-28 **on the web and in the app.** Sanad has a web sign-in, and the owner asks MoDEE for the website's access too (its own return address on madmoondeals.com, next to the app's). The website lists, buys and sells exactly like the phone. Checked in the backend: verification only gives the Verified badge (`User.verified`, `Item.sellerVerified`); it never blocks selling or buying, so nothing on the web waits for MoDEE. |

---

## 3. How it fits what's built

```
Browser ──(page request)──▶ madmoondeals.com        web-app: Node server, renders the page
                                    │                (public reads only, never signed in)
                                    └──▶ api.madmoondeals.com/v1 ──▶ PostgreSQL
Browser ──(fetch / live socket, with the cookie)──▶ api.madmoondeals.com/v1
Browser ──(photos)──▶ cdn.madmoondeals.com
```

* **The server renders public pages only:** home, category, search, listing, auctions, refurbished, legal. Those are the ones Google and WhatsApp read. It calls the API without any user's cookie, so a page can never show one person's data to another, and a page can be cached.
* **Everything signed in runs in the browser** and calls the API directly with the cookie. That keeps the per-IP limits honest: log-in is limited per IP + email, and if the web server sent every log-in, every visitor would share its one IP.
* **Shared code, not shared screens.** The phone screens are React Native and can't render in a browser. What's shared:
  * `frontend/src/lib/*` (money, listing rules, places, Arabic-friendly search folding, delivery problem reasons, IBAN, dates). It's imported through an alias, the same way `backend/` does (`@/*` → `../frontend/src/*`). Three files touch React Native: `types.ts` (a type only, `ImageSourcePropType`), `storage.ts` (MMKV) and `secureScreen.ts`. W0.4 moves the React Native part out of `types.ts`. The other two the web doesn't need.
  * `frontend/src/i18n/en.json` + `ar.json`: the same keys and the same words. Web-only text goes in `web-app/src/i18n/en.json` + `ar.json`, always both.
  * `frontend/src/legal` (`LEGAL_VERSION`): the same terms. Accepting them on the web counts for the app, and the other way round.
* **The API client** is small and written for the web, like `admin/src/api.ts`: fetch with `credentials: 'include'`, the same `ApiError` codes as `docs/API.md`, 401 → signed out.
* **Headers:** `X-Device-Id` = a random id per browser (kept in `localStorage`), used for view counts and the risk checker, as on the phone. No `X-App-Build`: the website is always the newest, and the server already treats a missing build as "not the app".
* **Ports on this PC:** 5173 figma-prototype, 5174 dashboard, **5175 web app**, 4000 API.

---

## 4. Pages

Signed-in pages are marked *noindex* and are never rendered on the server.

| Page | Address (Arabic shown) | Same as the app's | Server-rendered |
|---|---|---|---|
| Home | `/ar` | HomeScreen | ✅ |
| Category + filters | `/ar/c/mobiles?…` | CategoryScreen, FilterSheet (a side panel on a computer) | ✅ |
| Search | `/ar/search?q=…` | SearchScreen | ✅ |
| Listing | `/ar/listing/<id>-<words from the title>` | ProductScreen (photos, test certificate, similar items) | ✅ |
| Auctions | `/ar/auctions` | AuctionsScreen | ✅ |
| Certified Refurbished | `/ar/refurbished` | RefurbishedScreen | ✅ |
| Terms, privacy | `/ar/legal/terms`, `/ar/legal/privacy` | LegalScreen | ✅ |
| Sign in / sign up / reset | `/ar/account/sign-in` … | AuthScreen, EmailAuthScreen, ResetPasswordScreen | |
| Account | `/ar/account` | ProfileScreen (name, picture, card, delete, copy of my data) | |
| Saved | `/ar/saved` | SavedScreen | |
| Chats | `/ar/chats`, `/ar/chats/<id>` (two panes on a computer) | ChatsScreen | |
| Make an offer | from the listing page | MakeOfferScreen | |
| Bidding (live) | `/ar/listing/<id>/bid` | AuctionBiddingScreen | |
| Checkout | `/ar/checkout/<listing id>` | CheckoutScreen, LocationPrompt | |
| My orders, tracking, problem | `/ar/orders`, `/ar/orders/<id>` | OrderTrackingScreen, OrderProblemScreen | |
| Won auctions | `/ar/orders/won` | WonAuctions | |
| Sell, edit | `/ar/sell`, `/ar/listing/<id>/edit` | AddListingScreen, EditListingScreen, TestCertificateField | |
| My sales, payout account | `/ar/sales`, `/ar/sales/payout` | MySalesScreen, PayoutAccountScreen | |
| ID verification | `/ar/account/id` | IdVerificationScreen (Sanad, "coming soon" until MoDEE gives access, W-D14) | |
| Notifications | `/ar/notifications` | NotificationsScreen | |
| Support | `/ar/support` | SupportScreen | |
| Report | from a listing or chat | ReportScreen | |
| Courier account | any page | (not on the web) "use the app" | |
| Not found, error | | | ✅ |

---

## 5. Phases

### W0. Set-up ✅ 🤖

| # | Task | Status |
|---|---|---|
| W0.1 | Make the project in `web-app/`: React Router 8 framework mode, TypeScript, Tailwind 4, port 5175. Library versions at least two weeks old, pinned exactly like the other projects. `npm run dev`, `build`, `start`, `typecheck`, `lint`. | 🔨 2026-11-28: React Router 8.5.1, React 19.3.1, Vite 8.3.8, Tailwind 4.3.5, TypeScript 6.0.3; dev, build, start, typecheck work; `/` → `/ar`, `/ar` rtl, `/en` ltr, other addresses 404. ✅ lint (ESLint 10; `ml-`/`text-right`-style classes are errors) |
| W0.2 | Colours and fonts from `frontend/src/theme` into Tailwind's theme, and the font files from `frontend/assets/fonts` served by the website. | ✅ 2026-11-28: `tailwind.config.ts` reads the app's `colors.ts` + `typography.ts` (same class names as the app), the app's 8 font files and logo used straight from `frontend/assets`, nothing copied. The fonts are .ttf (1.4 MB together): W8.3 turns them into smaller .woff2 |
| W0.3 | Languages: `/ar` and `/en` routes, `<html lang dir>`, start/end spacing everywhere (never left/right), the shared i18n files + web-only files. A check that every key is in both languages. | ✅ 2026-11-28: i18next 26.5.2 + react-i18next 17.1.0 (the app's versions), one instance per language, typed keys, `npm test` (Vitest) checks both languages have every web key and no empty text (fails when a key is removed) |
| W0.4 | Shared code: the alias to `frontend/src/lib`, `types.ts` split so it has no React Native import, the phone app's tests still green. | ✅ 2026-11-28: `types.ts` has its own `ImageSource` (number or `{ uri }`) and takes icon names from the new `components/icons/names.ts` (the icons must match that list exactly, or the app's type check fails). `web-app/src/shared.test.ts` follows every import from the shared files and fails on any React Native package (it failed on the old `types.ts`). App: types, lint, 278 tests; backend types |
| W0.5 | API client (cookie, errors, device id, timeout) + a contract test that every endpoint the website calls is in `docs/API.md`, like `httpContract.test.ts`. | ✅ 2026-11-28: `src/api/client.ts` uses the app's own `ApiError` + `errorMessageKey`; on the server only public GETs with no cookie (anything else throws), in the browser `credentials: 'include'`, `X-Device-Id` per browser, `X-Requested-With: madmoon-web` on every change, 401 signs out except on `/auth/*`. `contract.test.ts` reads every `api.*()` call and fails on an undocumented endpoint or a path it can't read. Both shown to fail when broken. `API_URL` (server) and `VITE_API_URL` (browser), default `http://localhost:4000/v1` |
| W0.6 | Security headers like `admin/securityHeaders.ts`: a strict Content-Security-Policy, no framing, HTTPS only in production. | ✅ 2026-11-28: `src/security.ts` + `src/entry.server.tsx` (React Router's own entry plus the headers): a fresh nonce per page, `script-src 'self' 'nonce-…'` (no unsafe-inline/eval), `connect-src` only the API and its live socket, no framing, HSTS + upgrade when the API is https, location allowed for checkout only. The development server gets the other headers but no script policy. Checked in Chrome on the built site: the page starts with 0 violations; with the nonce taken out of the policy it doesn't start and Chrome logs 5 |
| W0.7 | CI: a `web-app` job in `.github/workflows/ci.yml` (types, lint, unit tests, build). A section in `HOW_TO_RUN.txt`. A row in `CLAUDE.md`. | ✅ 2026-11-28: the job deliberately doesn't install `frontend/`, so React Native creeping into the website fails it; `npm audit` and weekly Dependabot for `web-app/`. Run on this PC with `frontend/node_modules` hidden: it found that Vite read the app's `tsconfig.json` (which extends a React Native package) for shared files, fixed with `tsconfig: './tsconfig.json'` in the Vite and Vitest configs; then types, lint, tests and build all pass without the app's packages. Not run on GitHub yet (needs a push) |

### W1. The backend, for browsers 🔨 🤖

Every item gets an end-to-end test that fails without it (CLAUDE.md), and a line in `SECURITY_PLAN.md` (new part: S12 Web).

| # | Task | Status |
|---|---|---|
| W1.1 | `WEB_ORIGIN` in `env.ts` (required in production, `https://`). CORS with credentials for that origin only. The dashboard's `ADMIN_ORIGIN` stays as it is. | ✅ 2026-11-28: never on `/v1/admin`, look-alike origins get nothing, `Vary: Origin` always; production refuses to start without an https one. `settings.e2e.ts` (fails without the change), full e2e 284, `check:attack` clean. S12.1 in `SECURITY_PLAN.md` |
| W1.2 | Cookie sessions: the log-in, sign-up, Google and Apple answers set a `madmoon_session` cookie (httpOnly, Secure, SameSite=Lax, domain `.madmoondeals.com`, 60 days like the app) when the request comes from `WEB_ORIGIN`. `requireUser` accepts the bearer header **or** the cookie. Log-out clears it. Phone requests work exactly as before. | ✅ 2026-11-28, better than planned: `__Host-madmoon_session` with **no Domain** (only api.madmoondeals.com ever gets it, the website's own server never does; it doesn't need it, W-D3), and the website's sign-in answer carries no token. `webSession.e2e.ts` 9 tests (log-out, phone password reset, suspension, deletion end it; never opens `/v1/admin`); full e2e 293; `check:attack` clean |
| W1.3 | Protection against forged requests from other sites: a request that changes something and is signed in by cookie must come from `WEB_ORIGIN` (Origin header) and be JSON or carry `X-Requested-With`. Tests from a foreign origin, with no origin, and as a plain form post. | ✅ 2026-11-28, stricter: Origin **and** the header, always (`refuseForgedRequests`). Refused: another site, a look-alike, no origin, no or wrong header, a plain form post; allowed: the website, reads, the phone's token. Fails with the guard off; full e2e 294; `check:attack` clean |
| W1.4 | The live socket (`/v1/me/live`) takes the cookie too, with the same origin check. | ✅ 2026-11-28: the website's origin was refused by every live connection before; now allowed, and the cookie counts on `/v1/me/live` only from `WEB_ORIGIN`. `liveWeb.e2e.ts` (hears a new message through the cookie; other sites and no origin refused); full e2e 298 |
| W1.5 | Where to come back to after Sanad and after the bank's 3-D Secure page: back to the website when it started there. Only addresses on an allow-list, never a free `returnTo`. | ⬜ |
| W1.6 | A sitemap source: `GET /v1/listings` pages already work; check it's enough for 10k listings, or add a light `GET /v1/sitemap/listings` (ids + updatedAt). | ⬜ |
| W1.7 | `check:attack` additions: cookie without origin, a foreign origin, a stolen-cookie replay after log-out. | ⬜ |

### W2. The app's design, on the web ⬜ 🤖

W-D12: the website copies the phone app's design. Nothing new is invented: every colour, font, size, corner, shadow and icon comes from the app.

| # | Task | Status |
|---|---|---|
| W2.1 | Design pieces copied one for one from `frontend/src/components` and the Figma prototype: logo (`madmoon-mark.svg`), buttons, inputs, chips, condition tag, price, product card, countdown, bottom nav, sidebar, filter sheet, toast, empty and error views. The spacing scale from `frontend/src/theme/spacing.ts`. | ⬜ |
| W2.2 | A page in development only (`/dev/kit`) that shows every piece in Arabic and English, next to a screenshot of the same piece in the app (`figma-prototype/screenshots`), to compare. | ⬜ |
| W2.3 | Phone width: each page looks like the app's screen. Wider: the same pieces with more columns (product grid 2 → 3 → 4 → 5), the bottom nav becomes a top bar, the filter sheet becomes a side panel, chats show the list and the conversation side by side, the listing shows photos beside the price. | ⬜ |
| W2.4 | The owner looks at Home, Listing and Chats on a phone and a computer. | ⬜ 👤 |

### W3. Browse, public and found by Google ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W3.1 | Layout: header, search box, categories, language switch, footer with legal links. | ⬜ |
| W3.2 | Home and Certified Refurbished. | ⬜ |
| W3.3 | Category with the filters (the same filter rules as `lib/browsing.ts`, held in the address so a filtered page can be shared), search, endless list or pages. | ⬜ |
| W3.4 | Listing page: photos, condition, description, test certificate, seller, similar items, the auction countdown. Buttons that need an account ask to sign in and come back. | ⬜ |
| W3.5 | Auctions page with live bids on the open ones (`/v1/listings/:id/live`, no sign-in needed). | ⬜ |
| W3.6 | What Google and WhatsApp read: title, description, photo and price in the page head (Open Graph), both languages linked (hreflang), Product data (JSON-LD), `sitemap.xml`, `robots.txt`, *noindex* on signed-in pages. A sold or withdrawn listing says so (and isn't a broken page). | ⬜ |

### W4. Accounts ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W4.1 | Sign up with an email code, log in, reset password, terms accepted (`LEGAL_VERSION`), the common-password check from `lib/commonPasswords.ts`. | ⬜ |
| W4.2 | Google on the web: the same web client id the API already trusts (`GOOGLE_CLIENT_IDS`). The owner adds madmoondeals.com and `http://localhost:5175` as allowed JavaScript origins in Google Cloud. | ⬜ 👥 |
| W4.3 | Apple on the web: needs a Services ID in the Apple developer account. Waits for the same account the app needs. | ⏸ 👤 |
| W4.4 | Account page: name, picture, saved card, a copy of my data, delete account (the `OPEN_ORDERS` message), new terms prompt. | ⬜ |

### W5. Buying ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W5.1 | Saved items. | ⬜ |
| W5.2 | Offers and chats, live (unread counts, read marks), block and report from the chat. | ⬜ |
| W5.3 | Bidding, live, with the auction extension shown. | ⬜ |
| W5.4 | Checkout: delivery details, "use my location" through the browser's location → nearest area (+ street from `/geocode/reverse`), card with the fake provider and its 3-D Secure page, `PAYMENT_DECLINED`. | ⬜ |
| W5.5 | My orders, tracking, the PIN to give the driver, cancel before pickup, a problem at the door, won auctions waiting for payment. | ⬜ |

### W6. Selling ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W6.1 | Sell form: category → type → brand → model, condition, description (10 words or more, `lib/listing.ts`), price or auction, pickup details (remembered from the last listing, like the app), photos by drag and drop. | ⬜ |
| W6.2 | Test certificate for the types that need one. | ⬜ |
| W6.3 | Edit and withdraw, my sales, the payout bank account (IBAN check from `lib/iban.ts`). | ⬜ |

### W7. Trust and help ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W7.1 | Notifications page and the bell. | ⬜ |
| W7.2 | Support chat with the team. | ⬜ |
| W7.3 | ID verification with Sanad on the web (W-D14): the same consent text as the app, then off to Sanad and back to `/ar/account/id`. "Coming soon" (`SANAD_UNAVAILABLE`) until MoDEE gives access; `SANAD_MODE=fake` for tests. The Verified badge everywhere the app shows it. | ⬜ |
| W7.5 | Ask MoDEE for the website's Sanad access: the return address on madmoondeals.com, alongside the app's. | ⏸ 👤 |
| W7.4 | Courier accounts see "use the app". Admin accounts are pointed at admin.madmoondeals.com. | ⬜ |

### W8. Test gates ⬜ 🤖

| # | Task | Status |
|---|---|---|
| W8.1 | Playwright browser tests against a fresh backend (seeded, `PAYMENT_MODE=fake`), the same journeys as Maestro flows 01–13: browse, sign up, offer, bid, chat, buy, sell, problem, inbox. Phone width and computer width, Arabic and English. | ⬜ |
| W8.2 | A page check like the dashboard's `check:pages`: every page loads with no console error, in both languages. | ⬜ |
| W8.3 | Lighthouse on Home, Category and Listing: load under 2.5 s on a mid phone over 4G, accessibility and SEO scores 90+. The brand green `#7D9C65` on white is too pale for small text; use it for buttons and large text only. | ⬜ |
| W8.4 | The three-runs gate from `INTERNAL_READINESS_PLAN.md`, with the website included. | ⬜ |

### W9. Going live ⏸ D4 👥

| # | Task | Status |
|---|---|---|
| W9.1 | `web-app/Dockerfile`, next to the API on the host. | ⬜ |
| W9.2 | madmoondeals.com and www → the website, HTTPS, the cookie domain, `WEB_ORIGIN` set. | ⏸ the domain isn't bought yet |
| W9.3 | Google Search Console: send the sitemap. | ⬜ 👤 |
| W9.4 | Smart app banner: on a phone, "open in the app" on listing pages. The app and the website launch together (W-D13), so it's there from day one. | ⬜ |
| W9.5 | One launch day for both: the website's release follows the app's store review, not before. | ⬜ 👥 |

---

## 6. Risks to watch

* **The cookie is new attack surface.** Forged requests from other sites are the main one. W1.3 and W1.7 are not optional, and they go in `SECURITY_PLAN.md`.
* **Two front ends drift.** A rule written into a web page and not the backend is a bug. Shared helpers come from `frontend/src/lib`, and a new rule goes in the backend with its test.
* **Words drift.** Every text key in both languages, and a check in CI (W0.3).
* **Scrapers.** Listings are public anyway. The pickup phone and address never appear in listing answers (already true in the API). Watch the host's traffic after launch before adding a limit to public reads.
* **Payments.** Nothing on the web changes `BACKEND_REVIEW.md` H1–H9. Real money waits on Part E of `NEXT_STEPS.md`, the same as the app.

---

## 7. The owner's answers (2026-11-28)

1. Framework: React Router 8 (W-D1).
2. Couriers use the phone only (W-D6).
3. People post and sell from a computer too (W-D7).
4. Copy the app's design: the same colours, logo, spacing and fonts (W-D12).
5. The website and the app are released together (W-D13).
6. The website lists, buys and sells the same as the phone, and people can verify their ID with Sanad on the website too; the owner gets MoDEE's access for the web (W-D14).

Still open: W-D3, W-D5, W-D10 and W-D11 follow the recommendation unless the owner says otherwise. W-D8 and W-D9 wait on D4 and D2.
