// The sell form's rules, without React (the app's frontend/src/features/listings/screens/AddListingScreen.tsx
// checks the same things in handleSubmit). The rules themselves are the app's: the 10-word description
// (lib/listing.ts), the pickup's phone and address (lib/delivery.ts), money in fils (lib/money.ts). The
// server checks everything again; a VALIDATION answer naming a field lands on that field (serverProblems).
import { ADDRESS_MAX, ADDRESS_MIN, normalizeJordanMobile } from '@app/lib/delivery';
import { TITLE_MAX, descriptionValid, titleValid } from '@app/lib/listing';
import { jod } from '@app/lib/money';
import type { Condition, SaleType } from '@app/lib/types';
import { PRIVATE_KEYS } from '~/stores/session';

export const MAX_PHOTOS = 5;
/** docs/API.md → POST /uploads/listing-photo: JPEG, PNG or WebP, up to 10 MB. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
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

/**
 * Every problem, before anything is sent (empty = ready). `certificatePassed`: the shop's test report passed
 * the server's check for the device chosen now (certificate.ts).
 */
export function findProblems(fields: SellFields, photos: PhotoStatus[], needsCertificate: boolean, certificatePassed = false): Problems {
  const problems: Problems = {};
  if (photos.length === 0) problems.photos = 'photoRequired';
  else if (photos.some(status => status !== 'done')) problems.photos = 'photosPending';
  if (!titleValid(fields.title)) problems.title = 'titleRequired';
  if (!descriptionValid(fields.description)) problems.description = 'descriptionTooShort';
  // A type that needs the shop's test report: the report is checked against the brand, so that comes
  // first (the app's needs), and Publish waits for a pass.
  if (needsCertificate && !fields.brand.trim()) problems.brand = 'brandRequired';
  if (needsCertificate && !certificatePassed) problems.certificate = 'certificateMissing';
  const address = fields.pickupAddress.trim().length;
  if (address < ADDRESS_MIN || address > ADDRESS_MAX) problems.pickupAddress = 'pickupAddress';
  if (!normalizeJordanMobile(fields.pickupPhone)) problems.pickupPhone = 'pickupPhone';
  if (fields.saleType === 'fixed') {
    if (parseJodToFils(fields.price) === undefined) problems.price = 'priceRequired';
  } else {
    if (parseJodToFils(fields.startingBid) === undefined) problems.startingBid = 'priceRequired';
    const step = parseJodToFils(fields.increment);
    if (step === undefined || step < INCREMENT_MIN_FILS) problems.increment = 'incrementTooLow';
  }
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

/** Checked in the browser to help the seller; the server reads the bytes (S4). */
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
