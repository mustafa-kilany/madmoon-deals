# Certificate OCR: our own reader

Sellers of phones and electronics must upload a **shop test certificate**: a stamped paper from a
phone/electronics shop that names the device and its specs. Publish stays blocked until it passes
(`POST /test-certificates` → `testCertificateId` on `POST /listings`; rules in
[`docs/API.md`](../../docs/API.md#shop-test-certificates-phones--electronics)).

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

* **On a thread of its own, one photo at a time** (`paddleOcr.ts`): bids and chat don't wait for it. With 8
  photos in line the next seller gets 503 "try again in a minute". The thread ends after 5 minutes without photos.
* **A photo that takes over 45 seconds is given up.** The thread stops by itself between two steps. It must never be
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
* **A paper that fails is read a second time without its coloured ink** (`withoutInk`), which shows print under
  a blue or red stamp. What either reading shows counts; IMEIs from both are blurred.
* **Finding the model** in the text is `frontend/src/lib/modelNames.ts`: misread letters, Arabic names, wrapped names.
* An all-Arabic line with English in it is read in pieces: on its own the model skips the English part.
* Tests: `paddleOcr.test.ts` reads the pages in `samples/` with the real models. The end-to-end tests use
  `OCR_MODE=fake`, refused in production.

## Read on the seller's computer first (the website, 2026-12-26)

The owner's decision: on a computer, the seller's own machine does the reading and decides, so they publish without
waiting for the server. Same models, same code (`web-app/src/features/sell/readHere.ts`, `reader.worker.ts`), same rules
(`frontend/src/lib/shopReport.ts`, `deviceProof.ts`).

A seller controls their own computer and can make it say anything, so that answer only opens Publish. **The server reads
the same photo afterwards** (`src/modules/certificates/serverCheck.ts`), one at a time and only while no seller is
waiting for the reader. Until then buyers see no "details checked". If the server disagrees, the listing is hidden, staff
get it under Test certificates with the server's reasons, and that seller's computer isn't believed again until staff
approve the photo. If the server can't read a photo five times over, the listing stays without the badge and staff look.

Phones, weak computers and data saver: the server reads while the seller waits, as before. The same when the computer's
own reading doesn't pass.

The server still reads every photo once. What changes is when: nobody waits for it.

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
