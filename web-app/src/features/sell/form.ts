// The sell form's rules, without React (the app's frontend/src/features/listings/screens/AddListingScreen.tsx
// checks the same things in handleSubmit), as a Zod schema (W-D21). The rules themselves are the app's: the 10-word description
// (lib/listing.ts), the pickup's phone and address (lib/delivery.ts), money in fils (lib/money.ts). The
// server checks everything again; a VALIDATION answer naming a field lands on that field (serverProblems).
import { screenshotEnough, type ProofKind } from '@app/lib/deviceProof';
import { z } from 'zod';
import { ADDRESS_MAX, ADDRESS_MIN, normalizeJordanMobile } from '@app/lib/delivery';
import { TITLE_MAX, descriptionValid, titleValid } from '@app/lib/listing';
import { jod } from '@app/lib/money';
import type { Condition, SaleType } from '@app/lib/types';
import { PHOTO_MAX_BYTES } from '~/lib/photoToSend';
import { PRIVATE_KEYS } from '~/stores/session';

export const MAX_PHOTOS = 5;
/** docs/API.md → POST /uploads/listing-photo: JPEG, PNG or WebP. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** The app's title rule (2 to 100 characters, @app/lib/listing). */
export { TITLE_MAX };
/** The API's smallest auction step (docs/API.md: incrementFils at least 100). */
export const INCREMENT_MIN_FILS = 100;
export const CONDITIONS: Condition[] = ['new', 'excellent', 'good', 'loved'];
export const DURATIONS = ['1', '3', '7'] as const;
export type Duration = (typeof DURATIONS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** When an auction of this many days ends, counted from now (the app's 1, 3 or 7 days). */
export const auctionEnd = (days: Duration, now = Date.now()) => now + Number(days) * DAY_MS;

export type SellFields = {
  title: string;
  description: string;
  category: string;
  type: string;
  condition: Condition;
  brand: string;
  model: string;
  cityId: string;
  saleType: SaleType;
  price: string;
  startingBid: string;
  increment: string;
  duration: Duration;
  pickupAddress: string;
  pickupPhone: string;
  pickupNotes: string;
};

/** The parts of the form a message can sit on, in the order they're on the page. */
export const FIELD_ORDER = [
  'photos',
  'title',
  'description',
  'type',
  'brand',
  'model',
  'certificate',
  'location',
  'pickupAddress',
  'pickupPhone',
  'pickupNotes',
  'price',
  'startingBid',
  'increment',
  'duration',
] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];

/** What's wrong with a field; the page turns each into the app's words. */
export type Problem =
  | 'photoRequired'
  | 'photosPending'
  | 'titleRequired'
  | 'brandRequired'
  | 'descriptionTooShort'
  | 'certificateMissing'
  | 'certificateNeedsShop'
  | 'pickupAddress'
  | 'pickupPhone'
  | 'priceRequired'
  | 'incrementTooLow'
  | 'invalid';

export type Problems = Partial<Record<FieldKey, Problem>>;

/** A photo as the form sees it: still uploading, uploaded (its url), or failed. */
export type PhotoStatus = 'uploading' | 'done' | 'failed';

/** "12.5", "١٢٫٥" or "12,5" → 12500 fils; undefined unless it's a number above 0. */
export function parseJodToFils(text: string): number | undefined {
  const western = text
    .trim()
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٫,]/g, '.');
  if (!/^\d+(\.\d+)?$/.test(western)) return undefined;
  const fils = jod(Number(western));
  return fils > 0 ? fils : undefined;
}

const problem = (key: Problem) => ({ message: key });
const priced = z.string().refine(value => parseJodToFils(value) !== undefined, problem('priceRequired'));
const step = z.string().refine(value => (parseJodToFils(value) ?? 0) >= INCREMENT_MIN_FILS, problem('incrementTooLow'));

/**
 * The typed fields' rules (each message is a Problem). `needsCertificate`: the chosen type needs the shop's
 * test report, which is checked against the brand, so the brand is needed first (the app's needs).
 */
export function sellSchema(needsCertificate: boolean) {
  return z
    .object({
      title: z.string().refine(titleValid, problem('titleRequired')),
      description: z.string().refine(descriptionValid, problem('descriptionTooShort')),
      category: z.string(),
      type: z.string(),
      condition: z.enum(['new', 'excellent', 'good', 'loved']),
      brand: z.string().refine(value => !needsCertificate || value.trim() !== '', problem('brandRequired')),
      model: z.string(),
      cityId: z.string(),
      saleType: z.enum(['fixed', 'auction']),
      price: z.string(),
      startingBid: z.string(),
      increment: z.string(),
      duration: z.enum(DURATIONS),
      pickupAddress: z.string().refine(value => {
        const length = value.trim().length;
        return length >= ADDRESS_MIN && length <= ADDRESS_MAX;
      }, problem('pickupAddress')),
      pickupPhone: z.string().refine(value => Boolean(normalizeJordanMobile(value)), problem('pickupPhone')),
      pickupNotes: z.string(),
    })
    .superRefine((fields, ctx) => {
      // Only the prices of the chosen way of selling count.
      const check = (schema: z.ZodType, key: 'price' | 'startingBid' | 'increment') => {
        const result = schema.safeParse(fields[key]);
        if (!result.success) ctx.addIssue({ code: 'custom', path: [key], message: result.error.issues[0]!.message });
      };
      if (fields.saleType === 'fixed') check(priced, 'price');
      else {
        check(priced, 'startingBid');
        check(step, 'increment');
      }
    });
}

/** The typed fields' problems, by the schema (the first for each field). */
export function fieldProblems(fields: SellFields, needsCertificate: boolean): Problems {
  const result = sellSchema(needsCertificate).safeParse(fields);
  const problems: Problems = {};
  if (result.success) return problems;
  for (const issue of result.error.issues) {
    const key = issue.path[0] as FieldKey;
    problems[key] ??= issue.message as Problem;
  }
  return problems;
}

/** A settings screenshot isn't enough for this sale. Before there is a price, nobody is told off. */
export function needsShopFor(fields: Pick<SellFields, 'saleType' | 'price'>): boolean {
  if (fields.saleType === 'auction') return true;
  const priceFils = parseJodToFils(fields.price);
  return !!priceFils && !screenshotEnough({ saleType: 'fixed', priceFils });
}

/**
 * Every problem, before anything is sent (empty = ready): the photos, the typed fields' schema, and the
 * test report. `certificatePassed`: the shop's test report passed the server's check for the device chosen
 * now (certificate.ts).
 */
export function findProblems(
  fields: SellFields,
  photos: PhotoStatus[],
  needsCertificate: boolean,
  certificatePassed = false,
  kind: ProofKind = 'shop_certificate',
): Problems {
  const problems: Problems = {};
  if (photos.length === 0) problems.photos = 'photoRequired';
  else if (photos.some(status => status !== 'done')) problems.photos = 'photosPending';
  Object.assign(problems, fieldProblems(fields, needsCertificate));
  // Publish waits for a passed report.
  if (needsCertificate && !certificatePassed) problems.certificate = 'certificateMissing';
  if (needsCertificate && kind === 'device_screenshot' && needsShopFor(fields)) problems.certificate = 'certificateNeedsShop';
  return problems;
}

/** The first field with a problem, in page order (it gets the focus). */
export const firstProblem = (problems: Problems): FieldKey | undefined => FIELD_ORDER.find(key => problems[key]);

/** The API's field names (its VALIDATION messages start with them) → the form's. */
function fieldOf(path: string, saleType: SaleType): FieldKey | undefined {
  switch (path) {
    case 'titleAr':
    case 'titleEn':
      return 'title';
    case 'description':
      return 'description';
    case 'imageUrls':
      return 'photos';
    case 'priceFils':
      return saleType === 'auction' ? 'startingBid' : 'price';
    case 'incrementFils':
      return 'increment';
    case 'auctionEndsAt':
      return 'duration';
    case 'brand':
      return 'brand';
    case 'model':
      return 'model';
    case 'category':
    case 'type':
      return 'type';
    case 'locationId':
      return 'location';
    case 'testCertificateId':
      return 'certificate';
    case 'pickup.phone':
      return 'pickupPhone';
    case 'pickup.address':
      return 'pickupAddress';
    case 'pickup.notes':
      return 'pickupNotes';
    default:
      return undefined;
  }
}

/** The message each field shows when the server refuses it: its own message where it has one. */
const serverProblem: Partial<Record<FieldKey, Problem>> = {
  title: 'titleRequired',
  description: 'descriptionTooShort',
  certificate: 'certificateMissing',
  pickupAddress: 'pickupAddress',
  pickupPhone: 'pickupPhone',
  price: 'priceRequired',
  startingBid: 'priceRequired',
  increment: 'incrementTooLow',
};

/**
 * A VALIDATION answer's message ("description: at least 10 words; pickup.phone: …", backend
 * lib/errors.ts) → the fields it names. Parts that name no field of the form are left out (the page
 * shows the general message for them).
 */
export function serverProblems(message: string, saleType: SaleType): Problems {
  const problems: Problems = {};
  for (const part of message.split(';')) {
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    const field = fieldOf(part.slice(0, colon).trim(), saleType);
    if (field && !problems[field]) problems[field] = serverProblem[field] ?? 'invalid';
  }
  return problems;
}

/** A photo that goes as it is (the proof): checked in the browser to help the seller; the server reads the bytes (S4). */
export function photoFileProblem(file: { type: string; size: number }): 'photoType' | 'photoTooBig' | undefined {
  if (!PHOTO_TYPES.includes(file.type)) return 'photoType';
  if (file.size > PHOTO_MAX_BYTES) return 'photoTooBig';
  return undefined;
}

/** `list` with the item at `from` moved to `to`. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

// The place and pickup of this person's last listing, kept in this browser so the next one starts
// filled in (the app keeps it in its storage as 'sell.lastPickup'). One entry per person, so someone
// else signing in on this browser never sees it.
export type SavedPickup = { cityId?: string; address?: string; phone?: string; notes?: string };

// Forgotten at every sign-out with the rest of what's personal (stores/session.ts PRIVATE_KEYS).
const pickupKey = (userId: string) => `${PRIVATE_KEYS.sellPickup}${userId}`;

export function loadPickup(userId: string): SavedPickup {
  try {
    const saved = JSON.parse(localStorage.getItem(pickupKey(userId)) ?? '{}') as unknown;
    if (!saved || typeof saved !== 'object') return {};
    const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
    const { cityId, address, phone, notes } = saved as Record<string, unknown>;
    return { cityId: text(cityId), address: text(address), phone: text(phone), notes: text(notes) };
  } catch {
    return {};
  }
}

export function savePickup(userId: string, pickup: SavedPickup) {
  try {
    localStorage.setItem(pickupKey(userId), JSON.stringify(pickup));
  } catch {
    // Storage switched off: the next listing starts empty, as the first one did.
  }
}
