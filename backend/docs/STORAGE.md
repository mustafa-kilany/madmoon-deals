# File storage (SECURITY_PLAN S0.5, decision D1)

**Decided 2026-12-27:** photos are made small on the seller's device, checked and saved again by the server, kept in
Cloudflare R2, and shown from Cloudflare's copy nearest to the buyer. The database keeps only a link to each one.

`STORAGE=local` keeps files in `backend/uploads` and `backend/uploads-private`, for development.
Production **refuses to start** without `STORAGE=s3`: on most hosts the disk is wiped on every deploy.

## How a listing photo travels

1. **The device makes it small:** the website to 1600 px (`web-app/src/lib/photoToSend.ts`), the app to 1200 px
   (`frontend/src/features/auth/photoCapture.ts`). A phone's 3 to 12 MB become about 0.2 MB, and the place it was
   taken stays on the device. A browser that can't do it sends the photo whole.
2. **The server trusts none of it** (`modules/uploads`): it reads the bytes, turns the photo upright, drops every note
   in it, and saves two JPEGs: at most 1600 px for the listing's page, 400 × 400 for lists. About 100 KB together.
3. **Cloudflare shows it.** A browser keeps it for 30 days, Cloudflare's own copies for a day, so a deleted photo is
   gone from its address within a day.
4. **Clean-up:** a sold item's photos go as soon as it is delivered (`modules/selling/listingEnd.ts`), photos no listing
   used after a day, and those of a listing removed or taken down after 180 days (`modules/privacy/retention.ts`).

A proof photo (`POST /test-certificates`) is sent as it is, up to 10 MB: its small print has to be read.

## Why this way

| Instead of | Why not |
|---|---|
| Photos inside the database | About 50,000 fill its 15 GB, and every backup carries them |
| The server's own disk | Wiped at every deploy; a paid disk ties the API to one server |
| Sending straight from the device to R2 | Nothing would check the file or remove the GPS position first. Can be added behind `lib/storage.ts` if uploads ever need it |
| WebP or AVIF files | 30 to 40 KB less a photo, but WhatsApp previews and Meta's product catalogues are only sure of JPEG. Cloudflare can convert them on the way out later, without touching what is stored |
| Cloudinary, Bunny, Cloudflare Images | A monthly bill for what steps 1 and 2 already do |

**Room and price:** 10 GB are free, about 30,000 to 100,000 photos. After that $0.015 per GB a month ($0.0185 for
accounts opened from January 2027), downloads free: 1 million photos of 300 KB come to about $5.50 a month.

## What goes where

| Bucket | Holds | Who can read it |
|---|---|---|
| Public (`S3_PUBLIC_BUCKET`) | Listing photos, avatars, category pictures, blurred certificates. Random names. | Anyone, through `FILES_PUBLIC_URL` |
| Private (`S3_PRIVATE_BUCKET`) | Test certificate originals (IMEI, serial numbers) | Nobody directly. Admins with the `certificates` permission, through `GET /admin/certificates/:id/photo` |

The database stores `/files/listings/x.jpg` and `private:certificates/x.jpg`, never a full address, so a move to another
provider changes settings, not data.

## Setting up Cloudflare R2 (the plan's recommendation, D1)

1. Cloudflare dashboard → R2 → create two buckets: `madmoon-photos` and `madmoon-private`. Location **Western Europe
   (WEUR)**, beside the API in Frankfurt: it only counts the first time a bucket with that name is made. No jurisdiction
   (it changes the endpoint).
2. `madmoon-photos` → Settings → **Custom Domains** → `files.madmoondeals.com`. Leave `madmoon-private` with **no** public access and no domain.
3. R2 → **Manage API Tokens** → create one with *Object Read & Write*, limited to those two buckets. It shows the access key id and the secret once.
4. Set these in the host's secret settings (never in git):
   ```
   STORAGE=s3
   S3_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
   S3_REGION=auto
   S3_ACCESS_KEY_ID=…
   S3_SECRET_ACCESS_KEY=…
   S3_PUBLIC_BUCKET=madmoon-photos
   S3_PRIVATE_BUCKET=madmoon-private
   FILES_PUBLIC_URL=https://files.madmoondeals.com
   ```
5. **Check it:** `npm run check:storage` in the host's own shell (Render → the service → Shell), where the keys already are.
   It writes, reads and deletes a file in each bucket and proves the private bucket refuses anonymous reads.
   Do this **before** the first real upload.
6. On the `files.madmoondeals.com` domain add a Cloudflare response header rule: `X-Content-Type-Options: nosniff` (SECURITY_PLAN S4.4).

AWS S3, DigitalOcean Spaces and MinIO work the same way: only `S3_ENDPOINT` and `S3_REGION` differ.
