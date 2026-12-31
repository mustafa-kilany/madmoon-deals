# Certificate OCR: our own reader

Sellers of phones and laptops must upload a **shop test certificate**: a stamped paper from a
phone/computer shop that names the device and its specs. Publish stays blocked until it passes
(`POST /test-certificates` → `testCertificateId` on `POST /listings`; rules in
[`docs/API.md`](../../docs/API.md#proof-of-the-device-shop-test-certificates-and-settings-screenshots-phones--laptops)).

The server needs three things from the photo:

1. **The text** (Arabic + English, printed and handwritten): shop name and phone, device, specs, date.
2. **Where each word is**, to blur IMEI / serial numbers before buyers see the photo.
3. **Is there a stamp?** OCR can't answer this; it is a separate image check.

## The reader

No outside service (the owner's decision, 2026-12-26): the server reads photos itself with **PaddleOCR**'s
open-source models. No key, no cost per photo, and the photo never leaves the server.

| Part | What | Where |
|---|---|---|
| Finds the lines of text | `PP-OCRv5_mobile_det`, 4.8 MB, Apache-2.0 | `backend/assets/ocr/detect.onnx` |
| Reads a line (Arabic + English + digits) | `arabic_PP-OCRv5_mobile_rec`, 8 MB, Apache-2.0 | `backend/assets/ocr/read.onnx` |
| Runs the models | `onnxruntime-node`, MIT, on the processor | `src/modules/certificates/paddleWorker.ts` |
| Everything around them: boxes, straightening, Arabic order, which way up | Our own TypeScript, shared with the website | `frontend/src/lib/ocr/paddle.ts` |

The models are the official files from huggingface.co/PaddlePaddle. SHA-256: `detect.onnx`
`a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d`, `read.onnx`
`799113ebf267fbe742deb99eb36e8d42c9ddc5291ceacf92add41b4d52a59110`.

* **On a thread of its own, one photo at a time** (`paddleOcr.ts`): bids and chat don't wait for it. The thread
  ends after 5 minutes without photos.
* **No seller is turned down because the server is busy** (the owner, 2026-12-26). With 4 photos in line, or a reading that
  fails, the next photo is taken unread, the listing goes up without the proof, and the server reads it within 24 hours
  (below).
* **A photo that takes over 20 seconds is given up** (2 minutes when no seller waits). The thread stops by itself between two steps. It must never be
  ended from outside in the middle of one: that ended the whole server, every time (2026-12-26, found with a dense book page).
* **Measured 2026-12-26 on the owner's PC:** 0.6–1.6 s a page (a sideways one about double); the whole API
  peaked at 351 MB while reading (164 MB before). Render's half processor will be slower: not measured yet.
* **Accuracy, 2026-12-26:**
  * 161 real photos from the web (settings pages, and other pages with no device): 71 of the 73 that show a
    device passed for it, no wrong device passed. The rules were improved on these same photos, so expect
    somewhat less on new ones. Stamped Jordanian shop papers are still **not** measured.
  * 678 drawn pages, new to the final reader (every phone, tablet and laptop in our list; dark, tilted, blurred,
    stamped, creased, upside down): 657 passed for the right device, none for a wrong one.
  * 78 more pictures from the web (shop bills, receipts, boxes, adverts), 10 of them papers with a real stamp:
    30 of the 41 with a known model passed for it. At first 3 passed for a wrong one (17e as 17, 15 Pro Max as
    15 Pro, AirPods Pro 2 as the first); after the fix, none. All 5 stamped papers with a printed model we list
    were right, stamp and all. Model names written by hand are mostly missed (staff look at those). None of the
    papers is Jordanian. The owner's PC keeps them in `Desktop\ocr-photos`; never in the repo.
  * Scanned Arabic books, letters right: 81% (1948 print), 45% (1946), 14% (1869). It is made for short lines
    on screens and shop papers, not for books or handwriting.
* **Against known text, 2026-12-28** (the owner's idea: scanned books and other pictures whose exact words are known, so every
  miss is counted). Share of the words read right, before and after each line is trimmed to its writing (below):

  | Pictures | Before | After |
  |---|---|---|
  | Small Arabic print in 10 everyday fonts (Arial, Times, Calibri…), photographed at an angle, and a shop's report | 57% | 97% |
  | 8 modern Arabic books and laws, scanned | 92% | 93% |
  | 25 English book pages, 1609 to today | 98% | 98% |
  | 50 real receipts photographed with phones (CORD, CC BY 4.0) | 91% | 91% |
  | 25 Arabic book pages of every age, 1860s to today | 43% | 46% |

  Still not for old lead type, handwriting, decorative fonts, or text with every vowel mark written.
  50 drawn papers for 50 different phones and tablets, near and far, light and dark: 42 passed before, 49 now, and the IMEI
  was read on all 50. On 78 real photos from the web 76 name the same device as before and 2 now name it where they didn't.
  The pages and the scripts are not in the repo (Wikisource pages, picked at random).
* **Each line is trimmed to its writing before it is read** (`trimmed` in `paddle.ts`, 2026-12-28). The model sees every line
  48 px high. The box around small print was half empty, so the letters reached it tiny, and it skipped the thin ones. The
  boxes reported, and blurred, are still the whole ones. Looking for lines on a larger copy (1536 px, not 960) helped less and
  took 145 MB more, which Render's 512 MB doesn't have.
* **An Arabic line prints the "+" of "Galaxy S25+" on its far side** ("+Samsung Galaxy S25"): `plainNames` puts it back.
* **A paper that fails is read a second time without its coloured ink** (`withoutInk`), which shows print under
  a blue or red stamp. What either reading shows counts; IMEIs from both are blurred.
* **A paper photographed from far away gets a closer look first** (`closeUp`, 2026-12-28): the part with the writing,
  cut from the photo as it was sent. A phone's browser has no crop step, so it sends table and all. Four drawn
  papers, over 35, 50 and 65% of the photo's width: 3 of 12 passed before, 11 of 12 now; no wrong model. On the 18 real
  stamped or signed papers nothing got worse. The words go back to their place on the whole photo, so an IMEI only
  the closer look saw is blurred too. The server's later check only has the smaller copy it kept (9 of 12).
* **The app's crop step** gives the crop tool the largest photo it can use, and sends all of what is left
  (`photoCapture.ts`), 2026-12-28: a seller may tap Done without cropping, and the closer look needs the detail.
* **Finding the model** in the text is `frontend/src/lib/modelNames.ts`: misread letters, Arabic names, wrapped names.
* An all-Arabic line with English in it is read in pieces: on its own the model skips the English part.
* Tests: `paddleOcr.test.ts` reads the pages in `samples/` with the real models. The end-to-end tests use
  `OCR_MODE=fake`, refused in production.

## Published first, checked afterwards (2026-12-26)

The owner's decision: on a computer, the seller's own machine does the reading and decides, so they publish without
waiting for the server. Same models, same code (`web-app/src/features/sell/readHere.ts`, `reader.worker.ts`), same rules
(`frontend/src/lib/shopReport.ts`, `deviceProof.ts`).

A seller controls their own computer and can make it say anything, so that answer only opens Publish. **The server reads
the same photo afterwards** (`src/modules/certificates/serverCheck.ts`), and photos taken unread, one at a time. Sellers who wait go
first, until a photo has waited 12 hours. Until then buyers see no "details checked". If the server disagrees, the listing
is hidden, the seller gets a warning with the reason, staff get it under Test certificates, and that seller's computer
isn't believed again until staff approve the photo (the seller hears that too).

**Honest sellers and a poorer reading.** Of 49 good screenshots the seller's PC passed, the server refused 5: it had saved the
photo smaller first, and small print blurred. Proof photos are now kept sharper (quality 95): 1 of 49. For that one, when
the server reads the same page (60% of the words) and makes out no other device, the listing stays, without the badge and
without a warning, and staff look. If the server can't read a photo five times over, the listing stays without the badge and staff look.

Phones, weak computers and data saver: the server reads while the seller waits, unless it is busy. The same when the computer's
own reading doesn't pass.

The server still reads every photo once. What changes is when: nobody waits for it.

**Sizes buyers see.** A misread digit ("756GB") or the free space still counts as a spec on the photo, but only sizes that
are really sold are shown (`specsToShow` in `deviceProof.ts`).

**Measured 2026-12-26 on the owner's PC** (239 photos from the web, 32 scanned book pages; real models both sides):

* Settings screenshots: 73 show a device we list; the seller's PC passed 49, and the other 24 show no storage or serial.
  The PC filled in brand and model for 48, the brand only for 25, never the wrong one.
* Papers: 41 name a device we list; the PC found it on 32.
* Scanned Arabic books, letters right: 81% (1948 print), 45% (1946), 12% (1869). It isn't made for books.
* 20 sellers on computers at once: all accepted in 0.8 s; the server had read all 20 photos after about a minute.
* 20 on phones at once: everyone answered within 3.6 s, 15 of them unread; those were read within 48 s. Other requests stayed
  under 0.25 s and the server under 410 MB.
* The same 20 phones with the server held to half of one processor (Render's Starter plan): nobody turned down, the slowest
  answer 21 s, other requests usually 0.2 s; about 3.5 s a photo afterwards (some 1,000 an hour), 423 MB at most of Starter's
  512. Killed in the middle and started again: no photo lost, the one it was reading is taken up again within 10 minutes.

## The stamp, in three phases

1. **Now (no detector):** text checks decide pass or fail. Every certificate is saved with
   `stampChecked = false` and shows up in an admin review list. Admins reject fakes, which removes the
   listing. This also **collects labelled training photos** for free.
2. **Next:** add a stamp check to `src/modules/certificates/stamp.ts`, either
   - Claude vision with a yes/no question ("Is there an ink stamp of a shop on this paper? Answer
     with JSON `{ stamp: boolean, shopNameOnStamp?: string }`"), or
   - a small image classifier (Vertex AI AutoML or Azure Custom Vision) trained on the photos admins
     reviewed in phase 1. A few hundred stamped and unstamped photos is enough to start.
3. **Later:** a list of **trusted shops** (name + phone). Reports from known shops pass faster;
   shops whose reports keep getting rejected are blocked.

## Built (BACKEND_PLAN B4)

- `POST /test-certificates` (`src/modules/certificates/service.ts`): the photo is turned upright and
  stripped of EXIF → `ocr.read()` → `stamp.detect()` → `checkCertificateText()` → step 7 (same photo
  fingerprint or same IMEI / serial hash on a listing that isn't withdrawn → `already_used`) → a
  `TestCertificate` row. The original goes to `uploads-private` (never served).
- Blurred copy for buyers (`photo.ts`): the boxes of the words that make up an IMEI / serial are blurred.
- Settings screenshots (`kind: device_screenshot`): `checkScreenshotText()` in `frontend/src/lib/deviceProof.ts`; no
  blurred copy, because buyers never see them.
- `POST /listings` refuses a `requiresTestCertificate` type without a passed, unused certificate for the
  same type / brand / model (B4.5).
