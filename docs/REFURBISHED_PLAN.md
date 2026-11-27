# Certified Refurbished: the full options plan for Jordan

Written 2026-11-27. It builds on `REFURBISHED_SOURCING.md` (the short version) and decision D8 in `BACKEND_PLAN.md`.
Research was done on the web on 2026-11-26 and 2026-11-27. **Every fact about a business, a fee or a law is from a
web page, not from the business or the government itself.** Check each one before you sign or pay anything. The
things the research could *not* confirm are listed in §9.

---

## 1. The short answer

* **Yes, you can contact vendors, and you should start there.** The app already supports it: each vendor gets a
  store account and uploads stock with the Excel sheet or an API key. Nothing has to be built to run a pilot.
* **Start with shops that are already in Jordan.** Their phones are already legally in the country, so the TRC
  type-approval and IMEI-registration problems (§6) belong to whoever imported them, not to you.
* **Laptops are the easiest category.** Laptops with Wi-Fi are listed as exempt from TRC type approval by two
  compliance firms, and there is a long-running Amman refurbisher (Afkar / CompuCyCle-ME) that sells to dealers.
* **Importing your own stock (from the UAE first) is the next step, not the first one.** It ties up money, and
  phones need TRC type approval per model.
* **Do not do "order on demand from abroad"** using the personal-parcel allowance: it is meant for personal
  purchases, and phones brought in that way can be blocked by the networks.

## 2. What the app already has

Built and tested (branch merged 2026-11-13, `v0.9.0-internal`):

| Already works | Where |
|---|---|
| Store accounts, one per vendor, with their own API keys | dashboard → Refurbished; `npm run store` |
| Upload stock from an Excel/CSV sheet with preview and history | dashboard; `docs/refurbished-import-template.csv` |
| Upload by API (`POST /admin/refurbished/import` with the store's key) | `docs/API.md` |
| Grade (`like_new`, `excellent`, `good`), warranty 0–36 months, fixed price only | `Listing.warrantyMonths`, `refurbished_*` conditions |
| App users can't list refurbished items | `POST /listings` refuses the conditions |
| Refurbished switch on Home, store screen, banner, product page shows grade and warranty | app |
| Store pickup address for the courier | dashboard store page |

**Missing** (the build list is in §8): several units under one listing, a serial/IMEI and a test report per
unit, a warranty claim and return flow, the vendor's commission and payout, the connector to a vendor's own
web shop, and the price calculator for imported stock.

---

## 3. The six options

### Option A: Local vendors sell through Madmoon Deals (marketplace, commission) ★ start here

**How it works.** A shop that already buys, repairs and resells devices gets a store account. It uploads its
units; Madmoon Deals shows them under "Certified Refurbished", takes the payment, the courier picks up from the
shop, and Madmoon pays the shop after the delivery hold, minus a commission. The shop gives the warranty;
Madmoon's contract (§7) sets the minimum standard.

**Who to contact first** (public business details from their own pages, read 2026-11-27):

| Business | What their page says | Contact shown on the page | Why |
|---|---|---|---|
| **iService** (iservicejo.com) | New **and used iPhones**, MacBooks; "original products with warranty", delivery across Jordan, a refund/return policy page. Site is WordPress/WooCommerce (logo uploaded November 2026, so it's current) | Gardens Complex No. 64, beside Petra Exchange, Wasfi Al-Tal St., Amman · +962 7 8888 6620 | The closest fit for phones. WooCommerce means the connector (B8.7) could read their stock automatically |
| **Signals Electronics** (signalsjo.com) | New and used iPhones; **3 to 6 months warranty on used devices**, "a full check before delivery with a technical report" (page about 15 months old) | Their website's contact page | Already gives a test report, which is what "certified" needs |
| **Afkar for computers (CompuCyCle-ME)** | "Affordable **refurbished computers** with warranty"; in business 28+ years; trades, imports and exports used/refurbished PCs and laptops, sells to dealers and companies; **1-year warranty** on used machines | Middle East Circle, 313 Madaba St., Amman · +962 6 477 3386 | The laptop supplier. Ask for dealer prices and whether stock is corporate lease returns |
| **Digital Ring for Technology (DRT)** (drt-jo.com) | A used-laptops category, delivery to all of Jordan (only one item shown when read) | 0797 471 225 | Smaller laptop seller |
| **FLICK Mobile** (Abdoun) | Says 2-year warranty on used phones (a marketplace listing about 20 months old) | Find their current page | Check whether they still do it |
| **iRepair Mobile Center** (Shmeisani, end of Gardens St., opposite Safeway) | Repair and sales | 0790 111 625 | A **repair partner** for Option B rather than a seller |

**Also ask the big sellers about open-box and returned units.** iSystem (Apple Premium Reseller), Cellbay
(Apple Authorised Reseller, +962 6 582 9292), BCI, Smartbuy and the three networks (Zain, Orange, Umniah) sell
sealed new devices. Their *customer returns and display units* fit your own definition of refurbished exactly
("returned to the vendor, repaired, tested, sold again with a warranty"). They may send returns back to the
distributor, but one phone call per company finds out.

**Money you need:** almost none. **Time to start:** 2–4 weeks (contracts and the first upload).
**Legal load:** low (§6). **Risk:** quality differs between shops → the contract and your spot checks fix it.
**App work:** none for a pilot; §8 items 1–5 before scaling.

### Option B: "Madmoon Certified": you buy used devices, a partner shop refurbishes them

**How it works.** Madmoon Deals buys used phones and laptops (see sources below), a partner repair shop
(e.g. iRepair) tests, repairs and grades them for a fixed fee per device, and Madmoon sells them under its own
store account (`store-madmoon`, B13.1) with its own warranty.

**Where the used devices come from:**
* **Trade-in inside the app.** The research found **no trade-in programme at any Jordanian network or big
  shop** (Zain Kuwait has one, Jordan doesn't). That is a gap you could fill: a user who sells a phone on Madmoon
  Deals can take an instant fixed offer from Madmoon instead of waiting for a buyer.
* **Corporate and lease-return laptops** (Option C).
* **Vendors' trade-in piles**: shops that take old phones as part-payment often have more than they can sell.

**What it needs on top of A:** a check of every phone's IMEI against stolen lists before buying (§6.3), the
seller's ID (Sanad, already built), a data wipe with a certificate, and an inspection checklist.
**Money:** you pay for stock (start with 20–50 devices). **Margin:** the highest of all options.
**Risk:** stolen devices and bad buys. **App work:** §8 items 1–7, plus item 9 (trade-in offer).

### Option C: Corporate and lease-return laptops

Banks, telecom companies, universities, call centres and NGOs replace laptops every 3–5 years in batches. Buy
the batch, wipe and grade it (or let Afkar do it), sell under Madmoon's store or Afkar's.
* **Who to approach:** the IT or procurement manager of large employers in Amman; Afkar already buys this kind
  of stock and may sell to you or list it with you.
* **Government auctions:** the General Supplies Department (دائرة اللوازم العامة) is where state equipment
  would be sold off; the search found no current auction, so ask them directly.
* **Needs:** a data-erasure certificate per laptop (companies will ask for it before selling). Tools like
  Blancco or Phonecheck give one; neither publishes a price, ask for a quote.
* **Legal load:** low: laptops are listed as TRC-exempt (§6.1), and the devices are already in Jordan.

### Option D: Import graded stock and sell it yourself

**Where to buy** (their own descriptions; minimum orders from their sites):

| Supplier | Where | Minimum order | Note |
|---|---|---|---|
| Pro Tech Trading FZCO | Dubai Airport Free Zone | from 10 devices | Tested iPhones |
| Cellex Electronics Trading | Dubai | 20 units | |
| Universal Telecom FZCO | Dubai | 25 units | Inspected and graded |
| Remobile UAE | UAE | 50 units | Says it provides export documents |
| Phonesbulk | UAE | 100 used / 60 for "ASIS+" and CPO | Grades A/B/C |
| GSMBid | UAE, online auctions | none | Good for a small test buy |
| Mobi King Phones FZCO | Dubai | not stated | 3-month warranty |
| Back Market Pro | Europe | per seller | A marketplace of refurbishers, export depends on each seller |
| Foxway | Sweden | wholesale portal | Says it ships worldwide, including Asia |
| B2B Mobiles, RecirQ, HGC (laptops) | Spain / US / UK | see `REFURBISHED_SOURCING.md` | |

**The UAE first:** closer, cheaper freight, Arabic-speaking, and the suppliers already sell to the region.
**Warning from the industry:** "Grade A", "ASIS+" and "CPO" mean different things at each supplier. Get their
grading rules in writing and buy a small sample first.

**What it needs:** a customs broker, TRC type approval for each **phone** model (§6.1), registering the
imported phones so networks don't block them, sales tax (16%), lithium battery shipping rules, and your own
warranty (a foreign manufacturer warranty often doesn't work in Jordan).
**Money:** the most (stock + freight + approvals). **Time:** 2–3 months for the first phone batch; laptops sooner.
**App work:** §8 items 1–8.

### Option E: Order on demand from abroad (no stock) ✗ not recommended

You list a foreign supplier's catalogue and order each unit after a customer pays. The low "personal parcel"
customs rule (up to 200 JOD, a fixed 10% fee, as the Ministry of Finance described it) is for **personal**
purchases; using it to trade is likely not allowed, phones arriving this way risk being blocked, delivery takes
1–3 weeks and returns go abroad. Keep it for later, for rare expensive items, through a proper importer.

### Option F (alongside): "Madmoon Checked" inspection for ordinary users

Not refurbished, but close: the app already asks phone/laptop sellers for a shop's test certificate. Madmoon
could sell its own inspection (through the partner shop) as a paid extra on a user's listing. It earns money
from the repair partner from Option B without buying any stock.

---

## 4. Side by side

| | A Local vendors | B Madmoon Certified | C Corporate laptops | D Import | E On demand |
|---|---|---|---|---|---|
| Money up front | none | low–medium | medium | high | none |
| Time to first sale | 2–4 weeks | 1–2 months | 1–2 months | 2–3 months | — |
| Legal load | low | medium (stolen goods) | low | high (TRC, customs) | high |
| Your margin | commission | high | high | medium–high | low |
| Quality control | contract + spot checks | yours | yours | supplier + yours | supplier |
| App work before start | none | §8 1–7, 9 | §8 1–7 | §8 1–8 | big |

## 5. The recommended order

1. **Month 1 – pilot with 3–5 local vendors (A).** iService and Signals for phones, Afkar for laptops, plus the
   answers from iSystem/Cellbay/BCI on open-box units. Upload by Excel. Spot-check one unit in ten yourself.
2. **Month 2 – build the must-haves** (§8 items 1–5) from what the pilot shows.
3. **Months 2–3 – Madmoon Certified (B + C)** with one repair partner: laptops from companies, phones from the
   in-app trade-in offer.
4. **After about 3 months of sales data – import from the UAE (D)**, laptops and tablets first, phones once the
   TRC approval for the top 3–5 models is done.
5. **Skip E.**

---

## 6. What Jordan requires

### 6.1 Telecommunications Regulatory Commission (TRC)
* New **2025 instructions** on approving, bringing in, using, keeping and *trading in* telecom equipment
  (تعليمات شروط وإجراءات الحصول على الموافقة لإدخال أجهزة الاتصالات وأجهزة الاتصالات الطرفية إلى المملكة واستعمالها
  والاحتفاظ والمتاجرة بها لسنة 2025), in force from their Official Gazette date (September 2025). They replaced the
  2024 type-approval instructions.
* **Type approval** is needed for phones and SIM tablets: test reports from an accredited lab, a Declaration
  of Conformity, a GSMA TAC letter for cellular devices, labels with the IMEI; 3–5 weeks; through a company
  registered with TRC. Validity: two years (one year for a local representative of a foreign firm), as one
  consultant reads the 2025 text.
* **Exempt** according to the consultants: Bluetooth-only devices and laptops/PCs with a radio. Wi-Fi-only
  tablets, smartwatches and game consoles are not mentioned clearly: ask.
* **IMEI lists:** TRC keeps a white list (declared at customs, works), a black list (not declared, blocked) and
  a grey list (visitors). Phones imported through official channels with customs paid and sold by licensed
  companies are unaffected. **This is why buying phones that are already in Jordan from licensed shops (Option
  A) is the safe start.**
* None of the pages read covers **used or refurbished** devices specifically. Ask TRC (free line 117000).

### 6.2 Company, tax and invoices
* **Company registration** (Ministry of Industry, Trade and Supply), which you need anyway for the domain and
  the payment provider. Make sure the registered activities include trading in electronics and phones, and
  e-commerce.
* **Trade licence** from Greater Amman Municipality for the activity and the premises (any storage room).
  Ask whether buying and selling *used* phones needs extra registration with the police; the research found
  nothing either way.
* **Sales tax:** 16%. Registration is required above 75,000 JOD of goods a year, and **for importers there is
  no threshold**, so Option D means registering from day one.
* **JoFotara** e-invoicing has been mandatory since April 2025; who exactly is covered is unclear in the
  sources, so ask the accountant. The app's orders will need to produce these invoices for Madmoon's own sales.
* Under Option A you sell on behalf of the shop: the lawyer and accountant decide whether you invoice the
  customer or only invoice the shop for your commission.

### 6.3 Stolen devices
* Before Madmoon buys any used phone (Option B), check its IMEI. **GSMA Device Check** sells access to device
  recyclers, authorised dealers and repair centres; no public price, email DeviceCheck@GSMA.com. CeX in the UK
  checks every phone it buys this way.
* Ask TRC whether it offers an IMEI status check for businesses (the search found none for Jordan).
* Keep the seller's identity (Sanad) and the IMEI for every unit you buy.

### 6.4 Consumer protection
* **Consumer Protection Law No. 7 of 2017:** a defective item must be taken back or compensated; there is no
  general "changed my mind" right and no fixed number of days. Businesses must disclose condition and flaws.
* So the **grade, battery health, replaced parts and warranty must be shown on every listing**, and your own
  return window (§7) is a selling point, not a legal minimum. The lawyer (B12) confirms this.

### 6.5 Broken devices and e-waste
Units that can't be repaired go to a licensed e-waste recycler (the Ministry of Environment reported 8 licensed
recycling plants and 34 collection centres in July 2026; JoCycle is one Amman recycler). Ask for a receipt.

### 6.6 Optional: device insurance
BCI with gig-Jordan offered screen-breakage cover on phones they sell; Islamic Insurance (takaful) offers
electronics cover including theft. A "warranty + breakage cover" add-on at checkout is a later idea; ask them.

---

## 7. The vendor contract: the "Madmoon Certified" standard

Each vendor signs the same terms. Have the lawyer turn this into a contract.

| Term | Suggested minimum (your choice) |
|---|---|
| Grades | Like new / Excellent / Good, each with written rules and example photos |
| Battery | Phones ≥ 85% health (like new: ≥ 90% or new battery) |
| Parts | Non-original screens, batteries or parts must be stated on the listing |
| Tests | A checklist per unit (screen, touch, cameras, speakers, mics, charging, Wi-Fi, Bluetooth, SIM, Face/Touch ID, buttons); the report is attached to the unit |
| Identity of each unit | IMEI or serial number recorded; iCloud / Google account removed; data wiped |
| Warranty | At least 6 months on phones, 12 on laptops (the vendors above already give 3–12) |
| Return window | 7 days from delivery, no questions, item unused; vendor pays return delivery if the item is faulty or not as described |
| Stock accuracy | A sold unit must exist; an order cancelled because it doesn't counts against the vendor |
| Delivery | Ready for the courier within 24 hours of payment |
| Money | Commission per sale (e.g. 8–15%, your decision), paid out after the delivery hold (E6), returns deducted |
| Spot checks | Madmoon may buy one unit in ten to inspect; repeated failures end the contract |

### What to ask each vendor on the first call

1. How many refurbished/used units do you sell a month, by category?
2. Where does your stock come from (customer returns, trade-ins, imports)? Who imported the phones?
3. What tests do you run, and can you give a report per unit?
4. Warranty length and what it covers; what does your return policy say today?
5. Do you record IMEI/serial and remove accounts before selling?
6. Can you upload an Excel sheet weekly, or does your web shop have a feed (WooCommerce, Shopify)?
7. Can the courier pick up from you within 24 hours?
8. Commission you'd accept; how fast you need payment.
9. Do you have a commercial registration and a trade licence for this activity?
10. Would you refurbish devices for us for a fee per device (Option B)?

### A first message (WhatsApp or email, in Arabic)

> مرحباً، معكم [الاسم] من **مضمون ديلز**، تطبيق أردني جديد لبيع وشراء الأجهزة مع توصيل ودفع مضمون.
> نجهّز قسماً للأجهزة **المجدّدة المكفولة** (Certified Refurbished)، ونبحث عن محلات موثوقة تعرض أجهزتها
> المستعملة/المجدّدة عندنا بعمولة على البيع فقط، دون أي رسوم اشتراك. نحن نتولى الدفع والتوصيل من محلكم إلى
> الزبون. هل يناسبكم موعد قصير هذا الأسبوع لنشرح لكم الفكرة ونسمع شروطكم؟ شكراً لكم.

---

## 8. What to build in the app (when each option needs it)

Numbers are new tasks for `BACKEND_PLAN.md` B13; each gets its end-to-end test as usual.

| # | Task | Needed for | Size |
|---|---|---|---|
| 1 | **Several units under one listing** (`quantity`, B13.2): an order reserves one unit, sold out at 0 | A, B, D | 1 day |
| 2 | **One row per unit**: IMEI/serial, battery %, replaced parts, test report photo/PDF; the buyer sees the report of the unit they got | A, B, C, D | 2 days |
| 3 | **Warranty and returns**: a "return / warranty claim" button on the order for the return window and the warranty months, reasons list (like delivery problems), courier pickup back to the store, refund or repair, admin queue | A, B, C, D | 3 days |
| 4 | **Vendor commission and payouts**: commission % per store, store payouts after the hold, a store statement in the dashboard | A | 2 days (after real payments, Part E) |
| 5 | **Store staff log-in** to the dashboard, limited to their own store: upload, stock, orders, returns | A | 2 days (admin roles exist, B15.7) |
| 6 | `store-madmoon` + Madmoon's own warranty text (B13.1) | B, C, D | ½ day |
| 7 | Buying in: record each device Madmoon buys (seller, IMEI check result, price paid, partner shop's grade) | B, C | 2 days |
| 8 | Landed-cost calculator (B13.3) | D | 1 day |
| 9 | **Trade-in offer** for app users: price table by model and grade, instant offer, courier pickup, inspection, pay out or return | B | 4–5 days |
| 10 | Vendor web-shop connector (B8.7): WooCommerce first (iService runs it) | A, later | 2–3 days |

Items 1–3 are worth doing before the pilot grows past a few vendors. 4 waits for the payment provider (B1).

---

## 9. Not confirmed: check before relying on it

| Question | Who answers |
|---|---|
| Does the 2025 TRC text say anything about used/refurbished phones, or about dealers keeping IMEI records? | TRC, 117000, or the Official Gazette text |
| Do Wi-Fi-only tablets, smartwatches and consoles need type approval? | TRC or a compliance consultant |
| Customs duty on phones (HS 8517) and laptops (HS 8471) from the UAE / EU | A customs broker |
| Does trading in used phones need police registration or a special licence in Amman? | Greater Amman Municipality, a lawyer |
| Whether Madmoon must issue JoFotara invoices under Option A, or only the shop | An accountant |
| Whether Madmoon may hold buyers' money (escrow) for vendors | The lawyer (B12) and the payment provider (B1) |
| Every vendor's details above: still in business, warranty terms today | The vendors themselves |
| Whether any network or big shop would partner on trade-in | Zain, Orange, Umniah, Smartbuy |

## 10. Sources

* TRC 2025 instructions: Khaberni news report of the Gazette publication (16 Sep 2025); C-PRAV (13 Nov 2025),
  Nanotech, Eleos Compliance (17 Sep 2024), Datax International summaries of type approval.
* TRC white/black/grey lists and the 2025 statements: Jordanian news reports found in the search (2025).
* Vendors: iservicejo.com, signalsjo.com, drt-jo.com, jordanyp.com (Afkar for computers), cellbay.jo, isystem.jo.
* UAE suppliers: their own websites, found by search; not checked further.
* Consumer law: an academic study, a UNEP summary and a law-firm blog on Law No. 7 of 2017 (they differ).
* Customs parcels: Ministry of Finance and Jordan Times on the 200 JOD / 10% rule (some logistics sites claim a
  February 2026 change: unconfirmed).
* Sales tax and JoFotara: vatit.com and other e-invoicing guides (secondary).
* GSMA Device Check: devicecheck.gsma.com and its brief. E-waste: UNDP / Ministry of Environment, Petra (July 2026).
