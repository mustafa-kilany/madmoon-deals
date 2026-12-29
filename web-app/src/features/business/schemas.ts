// Business RFPs' forms (PATTERNS.md §7): the server's rules (docs/API.md → Business RFPs), checked here first
// to help; each message is a `web.business.errors.*` key. The server checks everything again.
import { z } from 'zod';
import { filsOf, fromJordanInput } from './format';
import { RFP_CATEGORIES } from './api';

export type ErrorKey = `web.business.errors.${'title' | 'summary' | 'place' | 'closes' | 'amount' | 'budgetOrder' | 'invites' | 'days' | 'valid' | 'reason' | 'text'}`;
const message = (key: ErrorKey) => ({ message: key });

const between = (min: number, max: number, key: ErrorKey) => z.string().refine(v => v.trim().length >= min && v.trim().length <= max, message(key));
/** JOD typed as text: empty, or a positive amount. */
const optionalAmount = z.string().refine(v => !v.trim() || filsOf(v) !== undefined, message('web.business.errors.amount'));
const NINE_DIGITS = /^\d{9}$/;

/** "200145873, 200145874" or one a line → the numbers, or undefined when one isn't 9 digits. */
export function invitesOf(text: string): string[] | undefined {
  const parts = text.split(/[\s,،]+/).filter(Boolean);
  return parts.every(p => NINE_DIGITS.test(p)) ? [...new Set(parts)] : undefined;
}

export const rfpSchema = z
  .object({
    title: between(3, 120, 'web.business.errors.title'),
    category: z.enum(RFP_CATEGORIES),
    summary: between(3, 300, 'web.business.errors.summary'),
    details: z.string().max(5000),
    budgetMin: optionalAmount,
    budgetMax: optionalAmount,
    deliveryPlace: between(3, 200, 'web.business.errors.place'),
    /** The browser's date-and-time field, read as Jordan time: "2027-01-20T17:00". */
    closesAt: z.string().refine(v => fromJordanInput(v) !== '' && Date.parse(fromJordanInput(v)) > Date.now(), message('web.business.errors.closes')),
    openToAll: z.boolean(),
    invites: z.string(),
  })
  .refine(v => !v.budgetMin.trim() || !v.budgetMax.trim() || (filsOf(v.budgetMin) ?? 0) <= (filsOf(v.budgetMax) ?? 0), {
    ...message('web.business.errors.budgetOrder'),
    path: ['budgetMax'],
  })
  .refine(v => v.openToAll || (invitesOf(v.invites)?.length ?? 0) > 0, { ...message('web.business.errors.invites'), path: ['invites'] });
export type RfpValues = z.infer<typeof rfpSchema>;

export const bidSchema = z.object({
  price: z.string().refine(v => filsOf(v) !== undefined, message('web.business.errors.amount')),
  days: z.string().refine(v => /^\d{1,3}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 730, message('web.business.errors.days')),
  /** The browser's date field: "2027-03-20". */
  validUntil: z.string().refine(v => !Number.isNaN(Date.parse(v)), message('web.business.errors.valid')),
  note: z.string().max(2000),
});
export type BidValues = z.infer<typeof bidSchema>;

/** A date field's day → the end of that day in Jordan, as the API takes it. */
export const endOfDay = (day: string) => new Date(`${day}T23:59:00+03:00`).toISOString();
