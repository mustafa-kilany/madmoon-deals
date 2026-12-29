// Business RFPs (PLAN.md W10): numbers and times as the pages show them. Latin digits in both languages,
// like prices (the app's lib/dates.ts); times in Jordan's time zone, whatever the computer's.
import { formatJOD } from '@app/lib/money';
import type { Lang } from '~/i18n';
import type { FileKind } from './api';

const locale = (lang: Lang) => (lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB');
const ZONE = 'Asia/Amman';

/** "20 Jan 2027, 17:00" */
export const formatDateTime = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(locale(lang), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONE });

/** A date-and-time field's "2027-01-20T17:00", read as Jordan time (UTC+3 all year since 2022) → ISO; '' when it isn't one. */
export function fromJordanInput(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return '';
  const at = new Date(`${value}:00+03:00`);
  return Number.isNaN(at.getTime()) ? '' : at.toISOString();
}

/** A moment as a date-and-time field writes it, in Jordan: "2027-01-20T17:00". */
export function jordanInput(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** "20 Jan 2027" */
export const formatDay = (iso: string, lang: Lang) => new Date(iso).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE });

/** "in 6 days", "in 5 hours", "in 3 minutes" (or "6 days ago"), in the page's language and its plural rules. */
export function relativeTime(iso: string, now: number, lang: Lang): string {
  const ms = new Date(iso).getTime() - now;
  const format = new Intl.RelativeTimeFormat(locale(lang), { numeric: 'always' });
  const minutes = Math.round(ms / 60_000);
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
  const hours = Math.round(ms / 3_600_000);
  if (Math.abs(hours) < 48) return format.format(hours, 'hour');
  return format.format(Math.round(ms / 86_400_000), 'day');
}

/** "90,000 – 110,000 JOD", "from 90,000 JOD", "up to 110,000 JOD", or undefined when not disclosed. */
export function budgetText(min: number | null, max: number | null, lang: Lang, words: { from: string; upTo: string }): string | undefined {
  if (min != null && max != null) return min === max ? formatJOD(min, lang) : `${formatJOD(min, lang)} – ${formatJOD(max, lang)}`;
  if (min != null) return `${words.from} ${formatJOD(min, lang)}`;
  if (max != null) return `${words.upTo} ${formatJOD(max, lang)}`;
  return undefined;
}

/** "1.8 MB", "64 KB" */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** What the person may choose in the file chooser, for each use (the server checks the bytes). */
export const ACCEPT: Record<FileKind, string> = {
  pdf: '.pdf,application/pdf',
  word: '.doc,.docx',
  excel: '.xls,.xlsx',
  powerpoint: '.ppt,.pptx',
};
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** The kind a chosen file would be, from its name; undefined for one the server won't take. */
export function kindOfName(name: string): FileKind | undefined {
  const extension = name.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') return 'pdf';
  if (extension === 'doc' || extension === 'docx') return 'word';
  if (extension === 'xls' || extension === 'xlsx') return 'excel';
  if (extension === 'ppt' || extension === 'pptx') return 'powerpoint';
  return undefined;
}

/** "98,400" typed in JOD → fils, or undefined when it isn't a positive amount (at most 3 decimals). */
export function filsOf(text: string): number | undefined {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,3})?$/.test(clean)) return undefined;
  const [whole, part = ''] = clean.split('.');
  const fils = Number(whole) * 1000 + Number(part.padEnd(3, '0'));
  return fils > 0 && Number.isSafeInteger(fils) ? fils : undefined;
}
