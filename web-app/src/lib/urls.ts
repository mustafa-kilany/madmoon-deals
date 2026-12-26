// Every address of the website (PLAN.md §4), built here and nowhere else (PATTERNS.md §3). The backend
// builds two of them itself after Sanad and the bank (backend/src/lib/webReturn.ts, W1.5):
// idVerification and order; urls.test.ts keeps both sides the same.
import type { CategoryId } from '@app/lib/types';
import type { Lang } from '~/i18n';

const part = encodeURIComponent;

/** "?a=1&b=2" from the values that are set, or "". */
function query(values: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}

export type LegalDoc = 'terms' | 'privacy';
export type EmailMode = 'signup' | 'login';
/** The RFP board's tabs: every RFP I can see, mine, the ones I bid on. */
export type BusinessView = 'open' | 'mine' | 'bids';

export const urls = {
  home: (lang: Lang) => `/${lang}`,
  refurbished: (lang: Lang) => `/${lang}/refurbished`,
  search: (lang: Lang, q?: string) => `/${lang}/search${query({ q })}`,
  /** `search`: the filters as search parameters (lib/browseParams.ts, W3.3), with or without "?". */
  category: (lang: Lang, id: CategoryId, search = '') => `/${lang}/c/${part(id)}${search && !search.startsWith('?') ? `?${search}` : search}`,
  auctions: (lang: Lang) => `/${lang}/auctions`,
  listing: (lang: Lang, id: string) => `/${lang}/listing/${part(id)}`,
  legal: (lang: Lang, doc: LegalDoc) => `/${lang}/legal/${doc}`,

  signIn: (lang: Lang, next?: string) => `/${lang}/account/sign-in${query({ next })}`,
  email: (lang: Lang, mode: EmailMode, next?: string) => `/${lang}/account/email${query({ mode, next })}`,
  resetPassword: (lang: Lang) => `/${lang}/account/reset-password`,
  account: (lang: Lang) => `/${lang}/account`,
  idVerification: (lang: Lang) => `/${lang}/account/id`,

  saved: (lang: Lang) => `/${lang}/saved`,
  makeOffer: (lang: Lang, listingId: string) => `/${lang}/listing/${part(listingId)}/offer`,
  chats: (lang: Lang) => `/${lang}/chats`,
  chat: (lang: Lang, chatId: string) => `/${lang}/chats/${part(chatId)}`,
  checkout: (lang: Lang, listingId: string, offerId?: string) => `/${lang}/checkout/${part(listingId)}${query({ offer: offerId })}`,
  orders: (lang: Lang) => `/${lang}/orders`,
  order: (lang: Lang, orderId: string) => `/${lang}/orders/${part(orderId)}`,
  cancelOrder: (lang: Lang, orderId: string) => `/${lang}/orders/${part(orderId)}/cancel`,
  orderProblem: (lang: Lang, orderId: string) => `/${lang}/orders/${part(orderId)}/problem`,

  sell: (lang: Lang) => `/${lang}/sell`,
  editListing: (lang: Lang, listingId: string) => `/${lang}/listing/${part(listingId)}/edit`,
  sales: (lang: Lang) => `/${lang}/sales`,
  payout: (lang: Lang) => `/${lang}/sales/payout`,

  notifications: (lang: Lang) => `/${lang}/notifications`,
  support: (lang: Lang, orderId?: string) => `/${lang}/support${query({ order: orderId })}`,
  report: (lang: Lang, about: { listing: string } | { user: string }) => `/${lang}/report${query(about)}`,

  // Business RFPs (W10): on a computer only (routes/computer-only.tsx). The backend builds two of them after
  // Sanad for Business: businessVerify and businessContract.
  business: (lang: Lang, view?: BusinessView) => `/${lang}/business${query({ view: view === 'open' ? undefined : view })}`,
  businessVerify: (lang: Lang) => `/${lang}/business/verify`,
  businessNewRfp: (lang: Lang) => `/${lang}/business/new`,
  businessRfp: (lang: Lang, rfpId: string) => `/${lang}/business/rfps/${part(rfpId)}`,
  businessBids: (lang: Lang, rfpId: string) => `/${lang}/business/rfps/${part(rfpId)}/bids`,
  businessContract: (lang: Lang, rfpId: string) => `/${lang}/business/rfps/${part(rfpId)}/contract`,
};
