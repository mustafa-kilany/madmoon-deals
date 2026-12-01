# Screenshots of the real app

Screenshots of the phone app itself (Madmoon Deals, `frontend/`), taken on the emulator
(`Medium_Phone_API_37.0`, 1080 × 2400, saved at half size) against the development API.
They replace the old Figma prototype's pictures (`figma-prototype/screenshots`, still
branded "Sahla") wherever the website is compared with the app: the kit page
(`/dev/kit`) and every page task in `web-app/PLAN.md`.

Names follow the prototype's: `NN-screen-ar.png` / `NN-screen-en.png`.

Taken 2026-12-01, signed in as the demo buyer ahmad@madmoondeals.com unless it says guest:

| Screen | What it shows |
|---|---|
| 01-home | Home with Recently viewed |
| 02-sidebar | The side menu, signed in as Ahmad. **Retake it:** it was taken while the app briefly had other icons (Lucide's), since put back |
| 03-search, 04-search-results | Search, then "cerato" |
| 05-auctions, 06-auctions-filter, 12-auction-bidding | Live auctions, their filters, the PlayStation 5 auction |
| 07-refurbished, 11-product-refurbished | The refurbished store, the Galaxy Tab S8 |
| 08-category, 09-filter-sheet | Mobiles & Tablets and its filters, as a guest |
| 10-product | The Kia Cerato 2019 (an ordinary listing) |
| 13-saved | Saved items, empty, as a guest |
| 14-auth, 15-email-auth | Join Madmoon Deals, then email, as a guest |
| 17-profile, 18-add-listing | Ahmad's profile, the Sell form |
| 19-make-offer, 20-chat | An offer on the Cerato, and the chat with Sami after his counter-offer |

**Can't be taken:** 21-checkout, 22-order-tracking, 23-courier. The app blocks screenshots on
those screens on purpose (`FLAG_SECURE`, SECURITY_PLAN S6.5): they come out black. Compare
those pages against the app on the emulator itself. 16-id-verification needs Sanad, which is
off in development.

**What the pictures show that is wrong in the app** (2026-12-01):
- 20-chat: the Accept / Reject buttons in a counter-offer are squeezed to a few letters per line
  and spill out of the bubble; in Arabic, the line "Counter offer: 9250 JOD" is in English.
- 12-auction-bidding (Arabic): the quick-add buttons say "+1 JOD" instead of Arabic.
- 05-auctions: the iPhone 14 Pro Max auction has no photo: its Unsplash link answers 404.

The demo data behind them, in the development database: the auctions' end times were moved
to "now + the demo minutes" (they had ended on 7–9 November), and Ahmad made a 9,000 JOD offer
on the Cerato that Sami countered at 9,250 JOD. The auctions end again within 2 days.

To retake one: start the emulator, Metro (`npm start` in `frontend`) and the API
(`npm run dev` in `backend`), open the screen in the app, and save a screenshot here
under the same name.
