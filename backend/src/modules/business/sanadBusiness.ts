import { randomInt } from 'node:crypto';
import { env } from '../../env';

// Sanad for Business (web-app/PLAN.md W10): an authorized signatory of a registered Jordanian company
// approves in the Sanad app, and Madmoon Deals gets the company's record from the Companies Control
// Department: its national number, legal name, activity, status and who may sign for it. Used twice:
// to verify the company, and to sign a contract in its name. Like the personal check (identity/provider.ts)
// it works with a pretend Sanad (SANAD_MODE=fake) until MoDEE gives Madmoon Deals access; until then
// SANAD_MODE=off answers 503 SANAD_UNAVAILABLE ("coming soon").
//
// Flow (to be confirmed with MoDEE's documents):
//   website → POST /business/verify or /business/rfps/:id/contract/sign → { redirectUrl }
//   Sanad → GET /v1/business/sanad/callback?code&state (this server) → back to the website's page

export type CompanyRecord = {
  registrationNo: string;
  legalName: string;
  activity: string;
  /** "active"; anything else (suspended, struck off) can't be verified. */
  status: string;
  registeredYear?: number;
  signatoryName: string;
  signatoryTitle: string;
  city: string;
  /** Sanad's reference for this check, for audits. */
  providerRef: string;
};

export interface BusinessSanadProvider {
  /** Sanad's consent page carrying our one-time `state`. `company`: the company it must be (signing, a re-check). */
  authorizeUrl(state: string, callbackUrl: string, company?: string): string;
  /** Sanad's one-time code → the company record (server to server). */
  exchange(code: string, callbackUrl: string): Promise<CompanyRecord>;
}

const FAKE_ACTIVITIES = ['Wholesale of office and IT equipment', 'Building and construction', 'Freight transport by road', 'Advertising and marketing'];

/**
 * Development and tests: approves at once, sending the person to our callback with a code that carries
 * a 9-digit national number: the given company's (signing, a re-check), or a new one.
 */
export const fakeBusinessSanad: BusinessSanadProvider = {
  authorizeUrl(state, callbackUrl, company) {
    const number = company && /^\d{9}$/.test(company) ? company : String(randomInt(200_000_000, 299_999_999));
    return `${callbackUrl}?${new URLSearchParams({ code: `fakebiz-${number}`, state })}`;
  },
  async exchange(code) {
    const number = /^fakebiz-(\d{9})$/.exec(code)?.[1];
    if (!number) throw new Error('Sanad for Business refused the code');
    return {
      registrationNo: number,
      legalName: `Test Company ${number.slice(-4)} LLC`,
      activity: FAKE_ACTIVITIES[Number(number) % FAKE_ACTIVITIES.length]!,
      status: 'active',
      registeredYear: 2014,
      signatoryName: 'Omar Haddad',
      signatoryTitle: 'General Manager',
      city: 'Amman',
      providerRef: `fakebiz-${Date.now()}`,
    };
  },
};

/** The provider in use, or null while Sanad for Business is off. */
export function businessSanad(): BusinessSanadProvider | null {
  return env.SANAD_MODE === 'fake' ? fakeBusinessSanad : null;
}
