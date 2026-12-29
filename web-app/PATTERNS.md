# Madmoon Deals website: how the code is written

The patterns every task follows. Written 2026-11-30 with `PLAN.md` (the tasks) and `DESIGN.md` (the look). The phone app's own patterns (DEVELOPMENT_GUIDE.md §3–§4) are the starting point: the website uses the same layers, the same names and the same libraries wherever a browser allows it, so someone who knows the app finds their way here.

---

## 1. Principles

1. **The server decides.** The website shows and asks; prices, fees, limits, turns, escrow and every check live in the backend. A rule written only into a web page is a bug (PLAN.md §6).
2. **Share, don't copy.** Rules, converters, types, words, colours and legal text come from the app through `@app/` (PLAN.md §3). If something the website needs is stuck in an app file next to React Native, move it out in the app (as W0.4 and W2.1 do) rather than copy it. **One exception: app files that import React at run time** (`hooks/useReconnecting.ts`). From `frontend/` they'd load the app's own React (two in one page) or, in CI, nothing; the website keeps a copy, and a test fails if the two differ. Type-only imports are fine (`tsconfig.json` points `@tanstack/react-query` at the website's copy, for CI).
3. **The app's shapes.** A web piece has the app piece's name, props and classes; a hook has the app hook's name and query key; a store has the app store's shape. Each file says which app file it follows.
4. **Public on the server, private in the browser** (W-D16). The website's server renders only what anyone may see, with no cookie. Everything signed in happens in the browser, straight to the API.
5. **A change isn't done until a test fails without it** (CLAUDE.md). For pages that's a Playwright spec (§12).
6. **Small and plain.** No library where a few lines do; no new pattern where one here fits.

---

## 2. Folders

```
web-app/
  PLAN.md  DESIGN.md  PATTERNS.md  README.md
  react-router.config.ts  vite.config.ts  vitest.config.ts  tailwind.config.ts  eslint.config.js
  e2e/                     Playwright: one spec per page task, support/ helpers, the runner (W2.3)
  src/
    root.tsx               <html>, providers (TanStack Query), the error page
    routes.ts              every address in PLAN.md §4
    routes/                one module per address: loader (public pages only), meta, headers, the page
      lang.tsx             the frame for one language: words, TopBar/BottomNav/menu/footer, the live socket
      account-only.tsx     the layout route around every signed-in page (§5)
    features/<area>/       one folder per area, like the app: catalog, auth, account, favorites, offers,
                           auctions, checkout, orders, listings, notifications, support, safety, legal
      api.ts               this area's calls: api.get(`/…`) + the app's converters from dto.ts
      hooks.ts             TanStack Query hooks with the app's names (useListings, useItem, …)
      schemas.ts           Zod schemas for this area's forms (§7)
      <Name>Page.tsx       the page bodies the routes render (HomePage, ListingPage, …)
      components/          pieces used only in this area (ListingGallery, BidPanel, OfferCard, …)
    components/            the kit (DESIGN.md §4)
      ui/                  Button, TextField, Select, Chip, Badge, Card, Text, Ltr, Sheet, …
      icons/               Icon and the paths
      frame/               TopBar, BottomNav, SidebarMenu, Footer, LoadingBar, SkipLink, PageHeader
    api/                   client.ts (W0.5), deviceId.ts, queryClient.ts, live.ts (§6)
    stores/                zustand: session, toast, ui, favorites, history, browse, delivery
    hooks/                 useHydrated, useNow, useMediaQuery, useDebouncedValue (the app's when shareable)
    lib/                   website-only helpers: urls.ts, seo.ts, browseParams.ts, safeNext.ts
    i18n.ts  i18n/         the words (W0.3)
    security.ts  nonce.ts  entry.server.tsx   (W0.6)
```

| In the app | On the website |
|---|---|
| `features/<area>/screens/XScreen.tsx` | `features/<area>/XPage.tsx`, rendered by `routes/<page>.tsx` |
| `features/<area>/hooks/*` | `features/<area>/hooks.ts`, the same hook names and query keys |
| `services/<area>/http.ts` | `features/<area>/api.ts`, with the converters from the app's `services/<area>/dto.ts` (W2.1) |
| `services/queryClient.ts` (`queryKeys`) | `api/queryClient.ts`, keys from the app's `services/queryKeys.ts` |
| `components/`, `components/ui/` | `components/`, `components/ui/`, the same names |
| `store/`, `features/*/store.ts` | `stores/` |
| `navigation/` (screens and params) | `routes.ts` + `lib/urls.ts` |
| `lib/`, `theme/`, `i18n/*.json`, `legal/` | imported from the app, never copied |

Names: components `PascalCase.tsx`, everything else `camelCase.ts`; one component per file; tests beside the code as `*.test.ts(x)`.

---

## 3. Addresses and routes

**Every address is built by `lib/urls.ts`**, never written by hand in a page. The backend builds two of them itself (W1.5: `/account/id`, `/orders/<id>`), and a test keeps both sides equal.

```ts
// lib/urls.ts
export const urls = {
  home: (lang: Lang) => `/${lang}`,
  listing: (lang: Lang, id: string) => `/${lang}/listing/${encodeURIComponent(id)}`,
  category: (lang: Lang, id: CategoryId, filters?: BrowseState) => `/${lang}/c/${id}${browseSearch(filters)}`,
  signIn: (lang: Lang, next?: string) => `/${lang}/account/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`,
  order: (lang: Lang, id: string) => `/${lang}/orders/${encodeURIComponent(id)}`,
  // … one per page in PLAN.md §4
};
```

**A route module** stays thin: it reads the address, loads public data (public pages only), sets the head, and renders a page from `features/`.

```tsx
// routes/listing.tsx: a public page
import { data } from 'react-router';
import { ApiError } from '~/api/client';
import { getItem } from '~/features/catalog/api';
import { ListingPage } from '~/features/catalog/ListingPage';
import { listingSeo } from '~/lib/seo';
import type { Route } from './+types/listing';

export async function loader({ params }: Route.LoaderArgs) {
  try {
    return { item: await getItem(params.id) };
  } catch (e) {
    if (e instanceof ApiError && e.code === 'NOT_FOUND') throw data(null, { status: 404 });
    throw e; // the error page, 503 when the API can't be reached
  }
}

export const meta = ({ loaderData, params }: Route.MetaArgs) => listingSeo(params.lang, loaderData?.item);
export const headers = () => ({ 'Cache-Control': 'no-cache' }); // §4.6

export default function Listing({ loaderData }: Route.ComponentProps) {
  return <ListingPage initial={loaderData.item} />;
}
```

(The names follow React Router 8's generated `+types`; check them with `npm run typecheck`.)

**Signed-in pages** have no `loader`. They sit under `routes/account-only.tsx` (§5), and their `meta` adds `noindex`.

**Choices live in the address.** Filters, sort, tab and search are search parameters, so a page can be shared, reloaded and gone Back from. `lib/browseParams.ts` turns `BrowseState` (the app's type, `lib/browsing.ts`) into parameters and back. It uses the API's own names (`q`, `format`, `types`, `brands`, `conditions`, `cities`, `verifiedOnly`, `endingSoon`, `sort`) with prices in JOD (`minPrice=120`), drops defaults, and ignores anything unknown. Typing a search or a price replaces the history entry; a chip or a tab pushes one.

**Every page from PLAN.md §4 is registered from W2.4 on**, pointing at a "coming soon" module (*noindex*) until its task replaces it. A link never 404s while the website is being built.

**Links** are `<Link>`. Cards and rails use `prefetch="intent"`, so a listing's data starts loading on hover or focus.

---

## 4. Data

### 4.1 Two places data comes from

| | Public pages (server) | Signed-in data (browser) |
|---|---|---|
| Who fetches | the route's `loader`, on the website's server | TanStack Query hooks, in the browser |
| With | `api.get` only, no cookie (`client.ts` refuses anything else on the server) | `api.*`, with the cookie, straight to the API |
| Then | seeds TanStack Query, which keeps it fresh in the browser | the same cache |
| Examples | categories, listings, a listing, its bids, the store | me, chats, offers, orders, sales, notifications, support |

### 4.2 TanStack Query

* One `QueryClient` per page the server renders and one per browser tab: made in `root.tsx` with `useState(() => new QueryClient(...))`. The app's defaults: `staleTime` 60 s, `retry` 1.
* **Query keys are the app's** (`@app/services/queryKeys.ts`, W2.1), so the app's live helpers (`applyLiveBid`, `applyAccountEvent`) and invalidations work unchanged.
* Hooks keep the app's names and options (`useListings`, `useItem`, `useChatThreads`, `useOrders`, …) and live in `features/<area>/hooks.ts`. Pages call hooks; hooks call `api.ts`; nothing else calls the API.
* Polling uses `config.pollMs` from the app. TanStack Query already pauses polling while the tab is hidden, as the app does in the background.

### 4.3 Seeding from the loader

```ts
// features/catalog/hooks.ts
export const useItem = (id: string, initial?: Item) =>
  useQuery({
    queryKey: queryKeys.item(id),
    queryFn: () => getItem(id),
    initialData: initial,         // from the loader: no second fetch when the page starts
    refetchInterval: q => pollFor(q.state.data), // live auctions only
  });
```

Lists do the same with `useInfiniteQuery` and the loader's first page as `initialData: { pages: [first], pageParams: [null] }`.

### 4.4 Changes

* **`useMutation` in the browser, never a React Router `action`** (W-D16): the website's server has no session to act with.
* `onSuccess` refreshes exactly what the app's hook refreshes (copy its `invalidateQueries` / `setQueryData`).
* **Wait for the server on anything about money or a turn** (pay, bid, offer, answer, cancel, payout): the button shows `loading` and the screen changes when the answer comes. Only harmless things change at once (the save heart, read marks).
* Errors are `ApiError`s: show `t(errorMessageKey(e))` (the app's messages), on the field when it's a `VALIDATION` about one field (§7).

### 4.5 The same page on the server and in the browser

A page's first render in the browser must match the server's HTML exactly, or React throws it away ("hydration" errors, which the browser tests fail on). So:

* Never read `window`, `localStorage`, `document`, `Date.now()` or `Math.random()` while rendering. Do it in an effect, or behind `useHydrated()`, which is `false` on the server and in the first browser render.
* Stores kept in `localStorage` (session hint, saved items, history, delivery details) load after the page starts (zustand `persist` with `skipHydration`, rehydrated in an effect in `root.tsx`). Until then the page shows what a guest sees, laid out so nothing jumps when the real values arrive.
* The countdown (`TimeLeft`) renders the server's text with `suppressHydrationWarning` and starts ticking after the page starts.
* Numbers, prices and dates are formatted the same way on both sides (`lib/money.ts`, `lib/dates.ts`, the page's language from the address, Jordan's time zone).

### 4.6 Caching

* Pages: `Cache-Control: no-cache`. Each page carries its own nonce (W0.6), and prices and bids change, so no shared cache may keep a page.
* The built JavaScript, CSS and fonts have hashed names and are cached for a year (`react-router-serve` does it).
* Speed comes from small pages and fast API answers (W8.3), not from caching pages.

---

## 5. Sign-in and the session

* **The cookie** (`__Host-madmoon_session`) belongs to api.madmoondeals.com. The website's JavaScript can't read it and the website's server never sees it (W1.2). The browser sends it on its own with `credentials: 'include'`.
* **Who's signed in** is the `session` store: `status` is `'unknown'` until `GET /me` answers in the browser, then `'guest'` or `'signedIn'` with the `User`. Only a hint (id, name, picture, role, verified) is kept in `localStorage`, so the frame can show the name straight after the page starts; `/me` is the truth.
* **While `unknown`** the frame's account corner shows a neutral placeholder: never "Sign in" to someone who is signed in.
* **Signing in** (`/auth/login`, `/auth/signup`, `/auth/google`, `/auth/reset-password`) answers `{ user }` with no token: put it in the store, refresh `['me']`, go to `next`.
* **Signing out** (`POST /auth/logout`, or any 401 on a signed-in call, through `setSignedOutHandler`): clear the session, saved items, delivery details and every private query (`removePrivateQueries` in `api/queryClient.ts`: me, chats, offers, support, notifications, won auctions; public listings stay so the page doesn't empty itself), close the live socket. A guest's `GET /me` at start answers 401, which Chrome prints as a console error; the browser tests allow that one only.
* **Gated actions** use `useRequireAuth()`, as the app: `requireAuth(to)` goes to `to` when signed in, else to `urls.signIn(lang, to)`. Save as a guest shows the app's toast instead, as the app does.
* **Signed-in pages** sit under `routes/account-only.tsx`: a spinner while `unknown`; a guest is sent to sign-in with `next`; a courier sees the courier page (W7.4); a customer with old terms gets the terms prompt (W4.5); otherwise the page.
* **`next` is checked** by `lib/safeNext.ts` before any move: only a path on this website in one of its languages (`/ar/…` or `/en/…`), with no `//`, `\`, scheme, control character or encoded trick; anything else goes home.

---

## 6. Live updates

* The helpers are the app's (`@app/services/negotiation/live.ts`): `connectLiveAccount` + `applyAccountEvent` for a signed-in person, `connectLiveBids` + `applyLiveBid` for an auction. They retry with a growing, random wait and notice a dead connection.
* **The account socket** (`/v1/me/live`) is opened once, by `useLiveAccount()` in `routes/lang.tsx`, for a signed-in customer. A browser sends the cookie on its own (a socket can't carry a header). It closes while the tab is hidden and opens again when it's visible, then catches up (the app does the same on going to the background). Chats, offers, support and notifications refresh through it.
* **An auction's socket** (`/v1/listings/:id/live`, public) is opened by `useLiveAuction(itemId)` on that page only. Bids go straight into the cache.
* Polling stays on as the safety net, slower while the socket is up (`config.pollMs`: `auctionLive` 15 s, `chatLive` 30 s; 3 s and 5 s while it's down). After a short time down, the reconnecting banner shows (the app's `useReconnecting`).

---

## 7. Forms

* **React Hook Form + Zod** (the app's versions, W-D21) for any form with more than one field; a single field uses `useState`.
* **Schemas reuse the app's rules:** `descriptionValid` (`lib/listing.ts`), the IBAN check (`lib/iban.ts`), the common passwords (`lib/commonPasswords.ts`), money as fils with `jod()` (`lib/money.ts`), the app's lengths and limits. A schema's message is a `t()` key.
* **The server checks everything again.** A `VALIDATION` answer naming a field ("description: …") goes under that field (the app's `useFieldError`); anything else is a message above the button.
* **Sending:** the button shows `loading` and can't be pressed twice; Enter sends; the first wrong field gets the focus.
* **Fields:** the right `type`, `inputMode` (`decimal` for money, `numeric` for codes and PINs) and `autoComplete`; numbers are typed left to right (`dir="ltr"`).
* **Work in progress** (the sell form) asks before leaving the page; a sent form doesn't.
* **Files:** photos are checked for their type before uploading (to help the person; the server decides), made small on the device by `lib/photoToSend.ts` (any size is welcome), and uploaded as soon as they're added, with progress and a retry. A proof photo goes as it is, up to 10 MB: its small print is read.

---

## 8. Words, numbers, dates

* `const { t } = useTranslation()` in pages; `i18nFor(lang).t` in `meta` and loaders. Keys are typed (W0.3): a wrong key doesn't compile.
* **The app's keys first.** A website-only word goes under `web.` in both `src/i18n/en.json` and `ar.json` (the test fails otherwise). Never change the meaning of an app key for the website: add a `web.` one.
* **No text typed into JSX** (lint, W2.6); the brand name is `t('common.appName')`.
* `useLocalized()` (the website's own, the same signature as the app's) shows `{ ar, en }` data in the page's language.
* Money with `formatJOD` / `Price`, numbers inside `Ltr`, times with `lib/dates.ts`, plurals with i18next's `count`.

---

## 9. Styling

* **Copy the app's classes.** A web piece starts from the app component's `className` strings, then adds only what DESIGN.md §2 lists. Where the app uses `style={{ … }}` for safe areas or measured sizes, use CSS (`env(safe-area-inset-bottom)`; the viewport meta has `viewport-fit=cover`).
* **Tokens only:** `brand-*` colours, the font classes, the app's sizes. No colour codes (lint).
* **Start and end, never left and right** (lint, W0.1). Icons that point pick their direction by language, as the app's `BackButton`.
* **Phone first**, then `sm:`, `lg:`, `xl:` (DESIGN.md §3.1).
* Class lists are template strings, as in the app, so a piece copies across without rewriting.
* No inline styles except values worked out at run time (an upload's progress width).

---

## 10. SEO and sharing

* **`lib/seo.ts`** makes a page's head: `seo({ lang, path, title, description, image, noindex })` returns the `meta` array: the title (`"<page> | مضمون ديلز"` / `"<page> | Madmoon Deals"`), description, `canonical` (`https://madmoondeals.com/<lang>/…`, from `PUBLIC_SITE_URL`), `alternate` links for `ar`, `en` and `x-default` (→ `ar`), Open Graph (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `og:locale` `ar_JO` / `en_US`, `og:site_name`) and `twitter:card` `summary_large_image`.
* **A listing:** the title and price in the title; the description's first sentence; its first full-size photo; and Product data:

  ```json
  { "@context": "https://schema.org", "@type": "Product", "name": "…", "image": ["…"], "description": "…",
    "offers": { "@type": "Offer", "price": "520.000", "priceCurrency": "JOD",
                "availability": "https://schema.org/InStock", "itemCondition": "https://schema.org/UsedCondition",
                "url": "https://madmoondeals.com/ar/listing/…" } }
  ```

  The price is fils turned into JOD as text with 3 decimals (never a float sum). Condition: new → `NewCondition`, refurbished grades → `RefurbishedCondition`, the rest → `UsedCondition`. Availability: active → `InStock`, reserved or sold → `SoldOut`. It goes in through one helper that escapes `<`, `>`, `&` and the two line-separator characters, so a title can't break out of the script tag.
* ***noindex*:** signed-in pages, searches (`/search`), reserved listings, "coming soon" pages. (A sold listing is deleted: a 404.)
* **`/sitemap.xml`:** the home, store, auctions and category pages, and every active listing (W1.6), each with its `ar` and `en` addresses linked; split into several files past 50,000 addresses.
* **`/robots.txt`:** allow all; disallow the signed-in paths and `/search`; point at the sitemap.
* **Status codes are real:** an unknown or withdrawn listing is a 404, an API outage a 503, `/` a redirect to `/ar`.

---

## 11. Security

The website's part of `docs/SECURITY_PLAN.md` S12. On top of W0.6 and W1:

* **The server renders without anyone's cookie**, and `client.ts` refuses anything but a public GET there (W0.5). Never add a way round it.
* **No outside scripts.** The security policy allows only our own files. Google's sign-in (W4.2) and the payment provider's card fields (D2) are the only planned exceptions, each added in `security.ts` for its own pages, with a test.
* **No HTML from data.** React escapes text. `dangerouslySetInnerHTML` only for JSON-LD, through §10's helper.
* **`next` and any address from outside** go through `safeNext` (§5). The bank and Sanad come back to addresses the backend builds (W1.5).
* **The browser keeps little:** the device id, the session hint (no email), saved ids, recently viewed, recent searches, and the delivery details. Personal ones (the hint, the delivery details) go at log-out.
* **Nothing secret in the website.** Everything in `VITE_*` and the built files is public. Secrets stay in `backend/.env`.
* **Uploads** are checked for type and size in the browser to help people; the server checks the bytes (S4).
* **Changes always carry `X-Requested-With: madmoon-web`** (client.ts does it; the API refuses a cookie change without it, W1.3).

---

## 12. Tests

| Kind | Where | Runs with | For |
|---|---|---|---|
| Unit | `src/**/*.test.ts` | `npm test` (Vitest, Node) | helpers: urls, safeNext, browseParams, seo, converters in use, stores |
| Component | `src/**/*.test.tsx` | `npm test` (Vitest, a browser-like DOM, Testing Library) | the kit's states, keyboard, both directions |
| Guards (from W0) | `api/contract.test.ts`, `shared.test.ts`, `i18n.test.ts`, `security.test.ts` | `npm test` | endpoints documented; no React Native in shared code; words in both languages; the security headers |
| Browser | `e2e/*.spec.ts` | `npm run e2e` (Playwright, W2.3) | every page task: the journey, the states, the screenshots |
| Backend | `backend/src/**/*.e2e.ts` | `npm run test:api` in `backend` | every API change (CLAUDE.md) |

**Browser tests (Playwright):**

* The runner starts its own backend (port 4100, database `madmoon_web_e2e_test`, `PAYMENT_MODE=fake`, `SANAD_MODE=fake`, `DEV_EMAIL_CODE=123456`) and the built website (port 5185). It never touches the development database or the owner’s ports 4000 and 5175.
* **The four views:** phone (390 × 844) and computer (1280 × 800), each in Arabic and English. Main journeys run in all four; others on a phone in Arabic and a computer in English.
* **A spec fails on any console error, hydration warning or failed request** that isn't expected.
* Find things the way a person does: by role and name (`getByRole('button', { name: … })` with the words from the i18n files), not by CSS classes.
* Sign in through the API (a helper) except in the sign-in specs themselves.
* **Screenshots** go to `e2e/shots/<task>-<page>-<view>.png` (not committed). For each page task, compare the phone ones with the app's screenshot of the same screen (`docs/app-screens/NN-name-ar|en.png`, the real app; take it on the emulator first if it isn't there) and say in the Result line that they match, or what differs and why.

**What the browser tests may look into:** the test build (`VITE_E2E=1`, set by `e2e/run.cjs` only) puts the query cache on `window.__madmoonQueryClient` and the account socket's status on `window.__madmoonLive`, so a spec can check live updates arrive. A real build has neither (W2.5 checked the built files).

**Showing a test fails without the change:** take the change out (`git stash push -- <file>`, or comment the line), run the test, see it fail, put the change back, see it pass. Say how in the task's Result line. Never loosen a test to make it pass.

---

## 13. Done: the checklist every task passes

- [ ] Everything under the task's **Done when** in PLAN.md is true.
- [ ] At phone width it looks like the app's screen, in Arabic and English (screenshots beside the app's); at computer width it follows DESIGN.md §3.4.
- [ ] Right to left in Arabic, left to right in English; numbers left to right in both.
- [ ] Only tokens and `t()` keys, in both languages; no colour codes; no text typed into JSX.
- [ ] Loading, empty, error, guest and signed-in states (and own, reserved, sold where they apply).
- [ ] Keyboard: everything reachable, the focus ring, the right labels, 44 px targets.
- [ ] No console errors, no hydration warnings, nothing jumping after the page starts.
- [ ] A test that fails without the change. In `web-app`: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` (and the task's `npm run e2e` spec from W2.3). In `backend`, when touched: `npm run typecheck`, `npm test`, `npm run test:api`, and `npm run check:attack` for security. In `frontend`, when touched: `npm run typecheck`, `npm run lint`, `npm test`.
- [ ] The paperwork: the task's status and Result line in PLAN.md; `docs/API.md` for API changes; `SECURITY_PLAN.md` for S items; `HOW_TO_RUN.txt`, `web-app/README.md` and CLAUDE.md for new commands.
- [ ] One commit with only the task's files (PLAN.md §8).

---

## 14. Libraries

* **Pinned exactly** (no `^`), at least two weeks old when added (W0.1's rule; check with `npm view <package> time`), and **the app's version** when the app has it: `@tanstack/react-query`, `zustand`, `react-hook-form`, `@hookform/resolvers`, `zod`, `i18next`, `react-i18next`.
* **To add when their task comes:** TanStack Query (W2.2 ✅), zustand (W2.4 ✅), Testing Library with jsdom for Vitest (W2.6 ✅; component tests start with `// @vitest-environment jsdom` and use `src/test/render.tsx`), React Hook Form + Zod (W4.1), Playwright (W2.3 ✅) and axe for Playwright (W8.4). Text typed into JSX is caught by ESLint's own `no-restricted-syntax` (W2.6), no plugin.
* **Not to add:** a UI kit or CSS-in-JS (the kit is the app's), an icon pack (the app's icons), a date library (`lib/dates.ts`), axios (`client.ts`), lodash, analytics or tracking scripts, outside fonts (the app's files).
* Install with `npm install` in `web-app` (not `npm ci` while the owner's `npm run dev` holds the files: it fails with EPERM). Adding a package can stop on `@hookform/resolvers`' optional valibot add-on (it clashes with React Router's valibot, never used here): add it with `--legacy-peer-deps`.
