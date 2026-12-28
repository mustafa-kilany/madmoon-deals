# Madmoon Deals website: design

How the website looks and behaves, on a phone and on a computer. Written 2026-11-30 with `PLAN.md` (the tasks) and `PATTERNS.md` (the code).

**The rule (W-D12):** the website is the app's design in a browser. Every colour, font, size, corner, shadow, icon, word and piece comes from the phone app (`frontend/src`) and its source, the Figma Make prototype (`../figma-prototype`). Compare against screenshots of the real app in `docs/app-screens`, not the prototype's pictures (those still say "Sahla"). When the app and the prototype differ, **the app wins**: it carries the owner's later decisions (for example, no "New" switch in the refurbished store). Wider screens show more of the same pieces side by side. Nothing new is designed.

The web needs a few things a phone doesn't: a mouse pointer, a keyboard, wide screens and a footer. They are all in §2 and §3, drawn only from the app's own colours and sizes, and used the same way everywhere. Anything not in this file is copied from the app as it is.

---

## 1. Tokens: the app's, and only the app's

The only source is `frontend/src/theme`. `web-app/tailwind.config.ts` reads it, so a colour changed in the app changes here too. Class names are the app's: `bg-brand-primary`, `font-heading-black`.

### 1.1 Colours (`frontend/src/theme/colors.ts`)

| Class | Hex | Used for |
|---|---|---|
| `brand-primary` | `#7D9C65` | Sage green: main buttons, the active tab, prices, focus |
| `brand-on-primary` | `#FFFFFF` | Words and icons on green, on espresso |
| `brand-secondary` | `#B93636` | Brick red: the auction timer icon, accents |
| `brand-espresso` | `#2C1E16` | Main text; the auction card; refurbished grade tags; the toast |
| `brand-warmgray` | `#78716C` | Second text, idle icons |
| `brand-lightgray` | `#FFFDF4` | The page (warm cream); pressed rows |
| `brand-surface` | `#FFFFFF` | Cards, headers, bars, sheets |
| `brand-muted` | `#FFF2A0` | Soft yellow highlight; selected text (§2) |
| `brand-border` | `#EAE6DF` | Borders and lines |
| `brand-success` / `-soft` | `#7D9C65` / `#F1F4ED` | Verified, "New" |
| `brand-info` / `-soft` | `#2563EB` / `#DBEAFE` | "Used - Excellent" |
| `brand-warning-text` / `-soft` | `#92400E` / `#FEF3C7` | "Used - Good", warnings, the reconnecting banner |
| `brand-danger` / `-soft` | `#DC2626` / `#FEE2E2` | Errors, "Used - Loved", delete |

No colour code is ever written in the website's code (a lint rule, W2.6). Opacity variants the app uses are fine (`bg-brand-espresso/60` behind a sheet, `bg-brand-surface/85` on the save heart). Small coloured text is too pale in a few places. **W-D15 (the owner, 2026-12-13): a darker shade, at least 4.5 : 1, in the app and the website together (PLAN.md W2.10).** Every word and icon in green, blue or red (`text-…`) takes it, and so does a fill with white words on it. The brand colours stay for fills without words, borders, focus rings, dots, progress bars, spinners and the logo; a white icon alone on the green (the sell button, the saved heart, the toast's tick) keeps the brand green too, since an icon needs 3 : 1 (3.08). `src/contrast.test.ts` (and the app's `colorContrast.test.ts`) fail on a brand colour left on words.

| Class | Hex | Used for (instead of) |
|---|---|---|
| `brand-primary-text` | `#5E754B` | Green words and icons: prices, links, the active tab, "New", Verified (`primary`, `success`); the fill of a button, badge, count or message bubble with white words |
| `brand-info-text` | `#1D4ED8` | The "Used - Excellent" tag's words (`info`) |
| `brand-danger-text` | `#B91C1C` | Error lines and icons, the "Used - Loved" tag, delete links (`danger`). The red Delete button keeps `danger` (white on it is 4.83) |

### 1.2 Type (`frontend/src/theme/typography.ts`)

| Role | Family | Class | Size |
|---|---|---|---|
| Page title | Cairo Black | `font-heading-black` | `text-xl` (20) |
| Section title | Cairo Black | `font-heading-black` | `text-sm` to `text-xl`, as the app's screen has it |
| Price | Cairo Black | `font-heading-black` | as the app (`text-lg` on cards, `text-3xl` on a listing) |
| Body, labels, buttons | IBM Plex Sans Arabic | `font-sans-regular` … `font-sans-bold` | `text-sm` (14); buttons `text-base` |
| Small print | IBM Plex Sans Arabic | `font-sans-medium` / `-bold` | `text-xs` (12), the app's `text-[11px]` and `text-[10px]` where it uses them |

One family per weight, as in the app: never add `font-bold` to these. The sizes are the app's on every width; the page doesn't grow its type on a computer. Body text is `text-brand-espresso` unless the app says otherwise.

### 1.3 Spacing, corners, shadows

| What | Value |
|---|---|
| Page edge | `px-5` (20) on a phone; `lg:px-8` on a computer (§3.2) |
| Between items | `gap-3` (12), `gap-4` (16); sections `gap-5` to `gap-8` as the app's screen |
| Corners | inputs and buttons `rounded-xl` (12), cards `rounded-2xl` (16), sheets `rounded-t-3xl` (24), pills `rounded-full` |
| Shadows | cards `shadow-sm`; the main button `shadow-lg shadow-brand-primary/20`; the toast `shadow-xl` |
| Touch target | 44 × 44 at least (`min-h-11`), as the app |

### 1.4 Icons and pictures

* **Icons:** the app's set (`frontend/src/components/icons/index.tsx`, names in `icons/names.ts`): 24 × 24 lines, stroke 2.5, round ends, the colour of the text around them. Sizes 16 inline, 20 in lists, 24 in bars (`theme/spacing.ts` `iconSize`). Chevrons and the back arrow point the reading way: the app picks `ChevronRight` in Arabic and `ChevronLeft` in English, and so does the website.
* **The logo:** `frontend/assets/logo/madmoon-mark.svg` (the م on espresso, the green line, the red dot) and the wordmark as `MadmoonLogo.tsx` draws it.
* **Listing photos:** square, `object-cover`, on `bg-brand-lightgray` while loading. Cards use `imageUrl` (the API's 400 × 400 thumbnail); a listing page uses `imageUrls` (up to 1600 px).
* **Category tiles:** the category's photo from the API, the line icon if it fails (`CategoryImage.tsx`).

---

## 2. What the web adds

Only these, and always these. Each is drawn from §1.

| What | How |
|---|---|
| **Hover** (only on devices with a pointer: Tailwind 4's `hover:` already checks) | Main button `hover:brightness-95`. Outlined button, chip, select `hover:border-brand-primary`. A card or tile that's a link `hover:shadow-md`. Icon buttons and list rows `hover:bg-brand-lightgray` (the app's pressed colour). Text links `hover:underline`. |
| **Pressed** | The app's own: buttons `active:scale-[0.98]`, category tiles `active:scale-95`. |
| **Keyboard focus** | Everything you can press: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary`. Fields keep the app's green border when focused. Never remove an outline without this. |
| **Pointer** | `cursor-pointer` on buttons and links (Tailwind 4 leaves buttons with the arrow). |
| **Selected text** | `selection:bg-brand-muted`. |
| **Page loading bar** | 2 px `bg-brand-primary` across the top while the next page loads, shown only after 150 ms so quick moves don't flash. |
| **Spinner** | The app's `ActivityIndicator` as a ring: `rounded-full border-2 border-brand-primary border-t-transparent animate-spin`, 20 px small, 36 px large. |
| **Skip link** | "Skip to content", hidden until focused, at the very start of the page. |
| **Footer** | On a computer and at the end of phone pages (§3.3). |
| **Scrollbars** | The browser's own. Sideways rows (rails, chips) hide it on a phone, as the app, and show it on a computer, where a mouse needs it. |

Nothing else: no tooltips (labels are written out, as in the app), no dark mode (the app has none), no animations beyond §8.

---

## 3. Layout: phone, tablet, computer

### 3.1 Widths

| Name | Width | Tailwind | Looks like |
|---|---|---|---|
| Phone | under 640 | (none) | The app's screen |
| Large phone, small tablet | 640 to 1023 | `sm:` `md:` | The app's screen, more columns |
| Computer | 1024 and up | `lg:` | The frame in §3.3; pages in columns (§3.4) |
| Wide | 1280 and up | `xl:` | Five columns of cards; labels beside the top bar's icons |

Write for the phone first, then add `sm:`, `lg:` and `xl:` changes. Only these four.

### 3.2 The page container

`mx-auto w-full max-w-7xl px-5 lg:px-8` around a page's content (1280 px at most). Forms and lists that read best narrow sit in a centred column inside it (§3.4).

### 3.3 The frame

**Phone and tablet (under 1024 px): the app, as it is.**

* **Page headers:** each page has the app's own header: the white bar of `ui/Screen.tsx` with the back button, the title and the page's buttons (`PageHeader`). Home's is the app's: the menu button, the mark, the greeting, the bell, Saved with its count, the language pill.
* **The bottom bar** (`BottomNav.tsx`) on Home, Auctions, Chats and Account, the app's four tabs: Home · Auctions · the raised round **Sell** · Chats (with the unread count) · Account. Fixed to the bottom, clear of the phone's home bar (`pb-[max(12px,env(safe-area-inset-bottom))]`); the page leaves room for it.
* **The side menu** (`SidebarMenu.tsx`) slides in from the start edge (right in Arabic, left in English) from Home's menu button: the account summary, the app's links, sign in or log out.
* **Fixed action bars** stay where the app has them: the listing's buy bar, the conversation's message field.

**Computer (1024 px and up): one top bar instead of the headers and the bottom bar.**

* **The top bar:** white, a line under it, `h-16`, it stays at the top as the page scrolls. At the start, the mark (36) and the name (`font-heading-black text-xl`), linking home. In the middle, the search field, in the style of Home's search pill (`rounded-full border border-brand-border`, the search icon, `home.searchPlaceholder`); Enter opens `/ar/search?q=`. At the end: Auctions, Certified Refurbished, the **Sell** button (`Button`, the Add icon), Chats (with the unread count), the bell, Saved (with its count), the account button (the picture, or the Profile icon for a guest), the language pill. Below 1280 px those links show their icon only (each keeps its name for screen readers); from 1280 px their label shows beside it.
* **The account button opens the same side menu** as on a phone, from the start edge. No new menu.
* **Page headers** become a plain row at the top of the content: the back button, the page's `h1`, the page's own buttons. No second white bar under the top bar. Home's header items are all in the top bar, so Home has none.
* **The footer** (§3.5).

### 3.4 How each piece spreads out

| The app's piece | Phone | Computer |
|---|---|---|
| Card grid (`ProductGrid`) | 2 columns | 3 from 640, 4 from 1024, 5 from 1280; `gap-3` (Saved: `gap-4`) |
| Home's category tiles | 4 in a row | 8 in a row |
| Home's refurbished banner and live auction | one under the other | side by side |
| Sideways rows (`ItemRail`) | swipe | the same row, wider, with a scrollbar |
| A listing, an auction | photos, then everything else | 12 columns: photos and description in 7, everything else in 5 beside them, staying in view as you scroll (`lg:sticky lg:top-20`) |
| Filters (`FilterSheet`) | the bottom sheet, with "Show N results" | a side panel at the start, `w-72`, staying in view; each change applies at once (prices after a short pause); the count shows above the results; "Reset" stays |
| Chats | the list, then the conversation | both: the list `w-96` with a line at its end, the conversation beside it |
| Checkout | the form, the pay bar at the bottom | the form in 7 columns, the summary with Pay in 5, staying in view |
| Forms (sign in, sell, account, offer, report, payout, support) | full width | a centred column: sign-in `max-w-md`, the rest `max-w-2xl` |
| Lists (orders, sales, notifications) | full width | a centred column `max-w-3xl` |
| Sheets and windows (`Sheet`) | from the bottom, `rounded-t-3xl`, a handle | a centred window, `max-w-md`, `rounded-3xl` |
| Toast | above the bottom bar (`bottom-24`) | bottom centre (`bottom-8`) |

### 3.5 The footer

Web only: Google needs the terms and privacy linked from every public page, and people look for them at the bottom. White, a line above it, `text-sm text-brand-warmgray`, in the page container: the mark, the About, How buying works and Help links (W7.7), the terms and privacy links, the support email, the language switch, and later the app store links (W9.4). On every page except Chats, checkout and the sell form, which fill the screen with one job. On a phone it sits above the bottom bar's room.

---

## 4. The kit: every piece and where it comes from

One web component per app component, with the **same name, the same props where they make sense, and the same classes**. Each file starts with a comment naming its app source. The kit page `/dev/kit` (W2.8) shows them all beside the app's screenshots.

**Part 1, base and controls (W2.6)**

| Web piece | App source | On the web |
|---|---|---|
| `Icon` | `components/icons/index.tsx`, `names.ts` | Inline `<svg>` with the app's paths; `aria-hidden` unless it's the only content (then a label); a test keeps the set equal to `iconNames` |
| `MadmoonMark`, `MadmoonLogo` | `components/MadmoonLogo.tsx` | The same drawing; the wordmark is text |
| `Text`, `Heading` | `components/ui/Text.tsx` | Plain elements with the app's default classes; `Heading` is a real `h1`/`h2`/`h3`, the level set by the page |
| `Ltr` | `components/ui/Ltr.tsx` | `<span dir="ltr">`: browsers treat it as the app's LRI … PDI |
| `Price` | `components/Price.tsx` | The amount in `Ltr` (`formatAmount`), then the unit, smaller (`currencyLabel`) |
| `TimeLeft` | `components/TimeLeft.tsx`, `features/auctions/hooks/useTimeLeftLabel.ts` | Ticks every second on its own; the server's text is kept until the page starts (PATTERNS.md §4) |
| `Spinner` | `ActivityIndicator` | §2 |
| `Button` | `components/ui/Button.tsx` | `<button>`, or a link that looks the same (`Link` for moving to a page); primary and secondary, sizes `sm` `md` `lg`, icon, `loading` (a spinner, presses blocked, `aria-busy`), `disabled` (`opacity-40`) |
| `TextField` | `components/ui/TextField.tsx` | `<input>` or `<textarea>`; the label is a `<label>`; the hint or error below, linked with `aria-describedby`, `aria-invalid` on error; the count at the end; variants `surface`, `muted`, `form`; `ltr` for numbers |
| `Select` | `components/ui/Select.tsx` | The browser's own `<select>`, in the app's box (`min-h-11 rounded-xl border`, `ChevronDown` at the end). The prototype did the same on the web, and a phone then shows its own picker |
| `Chip` | `components/ui/Chip.tsx` | `<button aria-pressed>`; selected = green border on soft green |
| `Badge` | `components/ui/Badge.tsx` | The five tones, the dot |
| `ConditionTag` | `components/ConditionTag.tsx` | The condition's colour pair; refurbished grades in espresso |
| `Card` | `components/ui/Card.tsx` | `bg-brand-surface rounded-2xl shadow-sm` |

**Part 2, the bigger pieces (W2.7)**

| Web piece | App source | On the web |
|---|---|---|
| `ProductCard` | `components/ProductCard.tsx` | An `<article>`: the photo and text are one link to the listing; the heart is a separate button laid over the photo (never inside the link); "Bid now" on auctions; the Verified badge, the countdown band, the warranty line. Hover per §2 |
| `ProductGrid` | `components/ProductGrid.tsx` | A CSS grid (§3.4); "Show more" as a real button, and the next page also loads when the end comes into view; a small spinner while it loads |
| `ItemRail` | `components/ItemRail.tsx` | Sideways row of small cards, `lg` and `sm` sizes |
| `CategoryTile` | Home's tiles, `components/CategoryImage.tsx` | A link with the photo square and the name under it (two lines) |
| `StatusView` | `components/StatusView.tsx` | The large spinner, or the error with Try again |
| `EmptyState` | the empty views on Saved, Chats, Orders, Search | Icon, title, a line, a button, as the app's screen |
| `Toast` | `components/Toast.tsx`, `store/toastStore.ts` | The espresso pill with the round status icon; `role="status"` (errors `role="alert"`); the app's timing; a press closes it |
| `Sheet` | `components/ui/Select.tsx` panel, `FilterSheet.tsx` | The browser's `<dialog>` (focus stays inside, Esc closes, focus goes back to what opened it); `bg-brand-espresso/60` behind; from the bottom on a phone, centred on a computer (§3.4) |
| `ConfirmDialog` | the app's `Alert.alert` confirmations | A `Sheet` with the question, Cancel and the action (red for delete) |
| `ReadMoreText` | `components/ReadMoreText.tsx` | Cut with `line-clamp-5`; "Read more" only when the text is longer |
| `UnreadBadge` | `components/UnreadBadge.tsx` | "99+" over 99; nothing at zero |
| `ReconnectingBanner` | `components/ReconnectingBanner.tsx` | `role="status"`, stays above the scrolling part |
| `SearchablePicker`, `CityPicker` | `components/SearchablePicker.tsx`, `CityPicker.tsx` | A `Sheet` with a search field and the list; arrow keys and Enter work; the app's Arabic-friendly search (`lib/text.ts`) |
| `BackButton` | `components/BackButton.tsx` | Goes back in the browser's history, or home when there is none |
| `PageHeader` | `components/ui/Screen.tsx` (its header) | §3.3 |

**The frame (W3.1):** `BottomNav` (`components/BottomNav.tsx`), `SidebarMenu` (`components/SidebarMenu.tsx`), `TopBar`, `Footer`, `LoadingBar`, `SkipLink` (§2, §3).

---

## 5. Words, direction and numbers

* **Arabic first.** `/ar` pages are right to left (`<html lang="ar" dir="rtl">`), `/en` left to right. Layout uses start and end only (`ms-`, `pe-`, `start-`, `text-start`, `rounded-s`): the lint rule refuses left and right.
* **The app's words.** Every word on a page is a key in `frontend/src/i18n/en.json` + `ar.json`. Words only the website needs live under `web.` in `web-app/src/i18n/`. Always both languages; never text typed into the page.
* **Listing text** comes in both languages (`{ ar, en }`) and shows in the page's. **Text people typed** (descriptions, messages, names) gets `dir="auto"`, so an English message reads left to right on an Arabic page and the other way round.
* **Numbers read left to right** everywhere, inside `Ltr`: prices, bids, PINs, order numbers, phone numbers, IBANs, the card's last 4, counts in sentences.
* **Money** is fils in the code and shown by `lib/money.ts` (`formatJOD`, `Price`): Western digits, "520 JOD" / "520 د.أ", decimals only when there are fils.
* **Times and dates** from `lib/dates.ts`, in Jordan's time. The countdown uses the app's labels.
* **Counts** use i18next's plurals, as the app (Arabic has six forms).

---

## 6. The pages

Each page copies the app's screen named here (and its screenshot in `docs/app-screens`). This section says what differs on the web and how each state looks. The states every page shares:

* **Loading:** server pages arrive whole. Frame pages show the app's large spinner in the middle until their data is there; a list that's loading more shows the small one at its end.
* **Error:** the app's `StatusView`: "Something went wrong loading this page." and Try again. A server page whose data can't be fetched shows the same inside the frame, with the status 503.
* **Not found:** the 404 page (§6.23).
* **A guest on a signed-in page** is sent to sign-in and comes back (PATTERNS.md §5).
* **An action that fails** keeps the page as it is and shows the app's message for that error code in a toast, or under the field it's about.

### 6.1 Home: `/ar` (HomeScreen, `01-home`)

* **Phone:** the app's screen. Header: menu, mark, the greeting (`h1`: "Welcome to Madmoon Deals", or with the name when signed in), the bell (signed in), Saved with its count, the language pill. Then the search pill (to Search), the category tiles four in a row, the refurbished banner (hidden while the store is empty), "Recently viewed" (this browser; hidden when empty), "Live auctions" with "See all" and the soonest-ending auction's big card. The bottom bar.
* **Computer:** the top bar instead of the header and the search pill; tiles eight in a row; the banner and the live auction side by side; recently viewed under them.
* **States:** the server sends the greeting without a name; the name and recently viewed fill in once the page starts. No live auction: that block isn't shown.

### 6.2 Search: `/ar/search?q=…` (SearchScreen, `03-search`, `04-search-results`)

* **Phone:** the header holds the back button and the field (focused on arrival) with a clear button. Empty field: recent searches (this browser, 6) and the category shortcuts. Typing: results after the app's pause, in the listing browser (§6.3); the address follows with `replace`, so Back doesn't step through every letter.
* **Computer:** the top bar's field is the search; the page shows the results with the filters panel.
* **States:** no results: the app's empty view with its suggestion. The page is *noindex*.

### 6.3 A category, and the listing browser: `/ar/c/<category>?…` (CategoryScreen, ListingBrowser, FilterSheet, `08-category`, `09-filter-sheet`)

* **The browser** (used by Search, Category, Auctions and the store): All · Buy now · Auctions with their counts, and the Refurbished switch beside them; type chips; Filters (with the number chosen) and Sort; a removable chip for each choice; "Shop by brand" where the app has it; the grid; "Show more".
* **Phone:** as the app. Filters opens the bottom sheet: price from and to (from > to shows the app's message), category, condition, place (with "near me": the browser asks for the location), type, brand, verified sellers only, ending soon; "Reset" and "Show N results" (the count asked of the server as the draft changes, as the app).
* **Computer:** the filters panel sits at the start, always open, and applies each change at once; Sort sits at the end of the toolbar.
* **Every choice is in the address** (PATTERNS.md §3), so a filtered page can be shared, reloaded and gone Back from.
* **States:** while new results load, the old ones stay, dimmed (the app's `keepPreviousData`). No results: the app's empty view with "Reset filters".

### 6.4 Certified Refurbished: `/ar/refurbished` (RefurbishedScreen, `07-refurbished`)

* The store's intro (the espresso badge, the title, the warranty line, the brands), "Shop by brand", type chips, the grid. No format tabs: refurbished stock is always a fixed price.
* **Computer:** the intro across the top, the filters panel and the grid under it.

### 6.5 Auctions: `/ar/auctions` (AuctionsScreen, WonAuctions, `05-auctions`, `06-auctions-filter`)

* The title with the green "Live" badge, its own search field, the auctions-only browser. Signed in: the "won, waiting for payment" list at the top (each with Pay).
* **Computer:** the same, with the filters panel.

### 6.6 A listing, fixed price: `/ar/listing/<id>` (ProductScreen, `10-product`, `11-product-refurbished`)

* **Phone:** the app's screen. The photo full width (square, on espresso) with the floating back, share and save buttons; the thumbnails overlapping its bottom edge; status (reserved or sold), the title (`h1`), the price (`text-3xl text-brand-primary`); the condition and place cards; the brand's guarantee box (certified refurbished); the shop's test report card (opens the report in a `Sheet`); brand and model; buyer protection and delivery; the seller card with Chat; the description with Read more; Report; similar items. The buy bar fixed at the bottom: Make an offer (outlined) and Pay now.
* **Computer:** two columns (§3.4). Start: the big photo (`rounded-2xl`) with the thumbnails in a row under it, then the description, then similar items. End, staying in view: status, title, price, share and save beside the title, the condition and place cards, the guarantee, the report card, brand, the trust cards, the seller card, then Make an offer and Pay now (full width of the column), then Report.
* **Thumbnails:** pressing one shows it; the arrow keys move between them.
* **States:** your own listing: Edit (on sale) or My sales (reserved), instead of buying. Reserved: "not available", no buy buttons, *noindex*. Sold (deleted once delivered), withdrawn or unknown: the 404 page. A guest pressing Make an offer or Pay now signs in and comes back here; Save as a guest shows the app's toast.
* **Share:** the browser's share sheet where there is one (phones), otherwise "copy link" with the app's toast. The text is the app's `product.shareText`.

### 6.7 A listing, auction: `/ar/listing/<id>` (AuctionBiddingScreen, `12-auction-bidding`)

* **The public part (W3.5):** the photos; the countdown (`TimeLeft`, the clock icon, brick red when under a minute as the app); the current bid (`Price`, large, green); the number of bids; the step; the bids so far (newest first: name as the API gives it, amount, time); similar items. It all updates live; a "reconnecting" banner if the connection drops.
* **Bidding (W5.3):** +5, +10 and +25 JOD buttons; your own amount (JOD, left to right, at least the current bid + the step); Place bid (`loading` while it's sent; the money is never shown as placed before the server says so); "you're the highest bidder" or "you've been outbid"; the notice when a late bid moves the end. Your own auction: a note instead of the controls. Ended: "Auction ended"; the winner sees Pay → checkout.
* **Phone:** the app's screen. **Computer:** the two columns of §6.6, with the bid panel in the end column.

### 6.8 Make an offer: `/ar/listing/<id>/offer` (MakeOfferScreen, `19-make-offer`)

* The item (photo, title, asking price), the amount field (JOD), the breakdown as you type (`calculateCheckoutBreakdown`: the offer, buyer protection 3% with a 1 JOD minimum, delivery 2 JOD, the total), Send. Then the conversation opens with the offer in it.
* **Computer:** a centred column.

### 6.9 Signing in: `/ar/account/sign-in`, `/ar/account/email`, `/ar/account/reset-password` (AuthScreen, EmailAuthScreen, ResetPasswordScreen, `14-auth`, `15-email-auth`)

* **The choice:** the logo, the title and line, then the buttons in the app's order: Google (W4.2), Apple (W4.3, hidden until then), Email, "Verify with your national ID" (W7.3); the terms note with its links.
* **Email:** sign-up (name, email, password with the app's rules and the common-password check) → the code step (6 digits, left to right, "send again" after the app's wait) → signed in. Log-in: email, password, "Forgot password". The fields use `autocomplete` (`name`, `email`, `new-password`, `current-password`, `one-time-code`) so browsers and password managers fill them.
* **Forgot password:** email → code and new password → signed in. It never says whether the email has an account.
* **Computer:** a centred card (`max-w-md`) on the cream page. After success, back to `next`.

### 6.10 Account, and ID verification: `/ar/account`, `/ar/account/id` (ProfileScreen, IdVerificationScreen, `17-profile`, `16-id-verification`)

* **Account:** the picture (press to change: choose a photo), the name, Verified or "verify your account" (→ ID); cards for: the name and city, the saved card (add, remove), won auctions waiting for payment, my listings, blocked people (unblock), "a copy of my data" (downloads a file), terms and privacy, delete account (red; a `ConfirmDialog`; `OPEN_ORDERS` explained), log out. A guest sees the app's sign-in prompt.
* **ID verification:** the app's screen: what Sanad is, the consent points (`sanadConsent`), "I agree" → off to Sanad. Back with `?sanad=` the page shows the outcome (verified, failed, expired, cancelled) once and takes it out of the address. "Coming soon" while Sanad isn't set up.
* **Computer:** a centred column (`max-w-2xl`).

### 6.11 Saved: `/ar/saved` (SavedScreen, `13-saved`)

* The header with the count, the grid (`gap-4`), or the empty view (the heart, the app's title and line, a button to browse). Reserved items show their state on the card; sold ones are gone, and no longer counted.

### 6.12 Chats: `/ar/chats`, `/ar/chats/<id>` (ChatsScreen, `20-chat`)

* **The list:** each conversation with the item's photo, the other person, the item's title, the last message, the time and the unread count; newest first.
* **A conversation:** the header (the other person, the item linked, a menu with Report and Block); the messages (mine at the end, theirs at the start, the app's colours), each offer as a card with its buttons following the turn (PLAN.md W5.2), the field at the bottom (grows to a few lines; on a computer Enter sends and Shift+Enter starts a new line; on a phone the send button sends). Read marks as the app.
* **Phone:** the list page, then the conversation page (no bottom bar there). **Computer:** both at once; with none chosen, the conversation side says to choose one.
* **States:** empty list: the app's empty view. Reconnecting: the banner above the messages.

### 6.13 Checkout: `/ar/checkout/<listing id>` (CheckoutScreen, LocationPrompt, `21-checkout`)

* The item and its price; the delivery details (name, a Jordanian mobile number, the area from `CityPicker`, street, building, notes), remembered in this browser for next time (another browser takes them from the last order); the first time, the app's prompt offers to fill them from the location (then the browser asks); a precise location is saved with the address for the driver, with a line saying so and a Remove button; the card (the saved one, or a new one); the breakdown; Pay (`lg`, `loading`) with the escrow line under it. Pay goes to the bank's page; the order page shows the result (§6.14).
* **Phone:** the app's screen, Pay in the bottom bar. **Computer:** the form in the wide column, the summary card with Pay in the narrow one, staying in view.
* **States:** declined: the app's message, try again. Not available any more: the app's message and a link back to browsing.

### 6.14 My orders: `/ar/orders`, `/ar/orders/<id>`, and the problem pages (OrderTrackingScreen, OrderProblemScreen, `22-order-tracking`)

* **An order card:** the order number, the item, the status badge, the escrow steps (paid and held → picked up → delivered → released); while the money is held, the **PIN** large (`font-heading-black`, left to right) with what to do with it; while it waits for the bank, "open the bank's page again"; cancel (before pickup); "a problem with the item" (at the door); why a delivery failed; "contact support" with the order number.
* `/ar/orders` lists them; `/ar/orders/<id>` shows one (the bank and the notifications link there). After the bank, `?payment=` shows a banner once (paid, declined, …) and leaves the address.
* **Cancel and problem pages:** the app's reason list (`lib/deliveryProblems.ts`) as large choices, "another reason" needs a few words, then confirm.
* **Computer:** a centred column (`max-w-3xl`).

### 6.15 Sell: `/ar/sell` (AddListingScreen, TestCertificateField, `18-add-listing`)

* The app's sections, each a card: **photos** (a grid of four with an "add" tile; drop photos on it or choose them; the first is the cover, marked; drag or the arrow buttons to reorder; a × to remove; each is made small on the device (`lib/photoToSend.ts`) and uploads at once with its progress; a failed one says why and can be tried again), title, **category → type → brand → model** (searchable lists), condition (chips), description (the word count as you type; 10 or more), the **test report** when the type needs one (PLAN.md W6.2), **price or auction**, **pickup** (place, street, phone; remembered from the last listing), then Publish (`lg`).
* **Computer:** a centred column (`max-w-2xl`).
* **States:** Publish stays off until the required parts are there; leaving with unsaved work asks first (the browser's own "leave page?").

### 6.16 Edit a listing, and my sales: `/ar/listing/<id>/edit`, `/ar/sales` (EditListingScreen, MySalesScreen)

* **Edit:** the sell form with what can't change shown but locked (category, type, brand, model; for an auction with bids, everything but the pickup), and Withdraw (red, a `ConfirmDialog`).
* **My sales:** each sale with its steps (get it ready → the driver has it → delivered), the money once delivered, and why a delivery failed or the buyer cancelled.

### 6.17 The payout account: `/ar/sales/payout` (PayoutAccountScreen)

* The account holder and the IBAN (left to right, shown in groups of four as typed, checked by `lib/iban.ts`); a change asks for the password, or for an emailed code on Google and Apple accounts; the 24-hour hold explained; afterwards only the last 4 show.

### 6.18 Notifications: `/ar/notifications` (NotificationsScreen)

* Newest first: the icon for its kind, the title, the line, the time, a dot until read. Opening the page reads them all. Each opens its page. Empty: the app's view.

### 6.19 Support: `/ar/support` (SupportScreen)

* The support email (a `mailto:` link) and the conversation with the team (theirs at the start, mine at the end), the field at the bottom; from an order, its number is shown and goes with the first message.

### 6.20 Report: `/ar/report?listing=…` or `?user=…` (ReportScreen)

* What's being reported, the reasons as large choices, details (optional, with the count), Send; then the app's "thank you" and back.

### 6.21 Terms and privacy: `/ar/legal/terms`, `/ar/legal/privacy` (LegalScreen)

* White page (the app's `tone="white"`): the title, the version line, each section's heading and text. A readable column (`max-w-3xl`) on a computer.

### 6.22 A courier's account

* On every page but terms, privacy and support: the mark, "Drivers use the Madmoon Deals app" in the app's words, the store links, log out.

### 6.23 Not found, errors, coming soon

* The mark, one line, "Go to the home page" (`root.tsx`'s `ErrorBoundary`, built in W0.1). "Coming soon" for an address whose task isn't done yet (W2.4), *noindex*.

### 6.24 About, how buying works, help: `/ar/about`, `/ar/how-it-works`, `/ar/help` (web only, W7.7)

* The terms page's look (§6.21): a white page, a readable column (`max-w-3xl`) on a computer, the title, then short sections with headings. How buying works goes step by step, each step with one of the app's own icons where one fits. Help is questions and answers (`<details>`, all closed, the first one open), then the support email and a button to the support chat (signed in) or to sign in (a guest). No pictures that aren't the app's.

---

## 7. Accessibility

The app's rules (DEVELOPMENT_GUIDE §3.5: labels on everything, 44 × 44 targets), and what a browser adds:

* **Real elements:** buttons are `<button>`, moving to a page is a link (`<a>`), fields have `<label>`s. Never a clickable `<div>`.
* **Landmarks:** `header`, `nav` (named: main, the bottom bar, the footer), `main`, `footer`; one `h1` per page, sections `h2`.
* **Keyboard:** everything works with Tab, Enter, Space and Esc, in reading order; the focus ring per §2; the skip link; after moving to a new page, focus goes to its `h1` and screen readers hear the new title.
* **Windows and sheets:** focus stays inside while open, Esc closes, focus goes back.
* **Announcements:** toasts and the reconnecting banner are polite live regions; a new bid and a new message are announced politely; a form's error is announced when it's sent.
* **Fields:** the error is tied to its field (`aria-describedby`, `aria-invalid`); the right `type`, `inputmode` and `autocomplete`.
* **Pictures:** a listing photo's text is the listing's title; decorative ones are empty (`alt=""`).
* **Colour:** never the only sign (a condition tag has its word; an error has its text). The contrast of small coloured text is W-D15.
* **Motion:** §8 turns off when the system asks for less motion.

---

## 8. Motion

Only the app's, at the app's speed, and none when the system asks for less (`motion-reduce:`):

| What | How |
|---|---|
| A sheet from the bottom | slides up 200 ms; the dark layer fades in 150 ms |
| A window on a computer | fades in 150 ms |
| The side menu | slides from the start edge 200 ms |
| A toast | fades up in, fades out |
| Pressing a button or tile | `active:scale-[0.98]` / `active:scale-95` |
| The page loading bar | grows across while loading (§2) |
