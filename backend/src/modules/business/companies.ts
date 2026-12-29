import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '../../db';
import { ApiError } from '../../lib/errors';
import { logger } from '../../lib/logger';
import type { Company, User } from '../../generated/prisma/client';
import { businessSanad, type CompanyRecord } from './sanadBusiness';

// Verifying a company and signing for it, both through Sanad for Business (sanadBusiness.ts). A trip is
// started on the website and finished when Sanad sends the person back to our callback, as the personal
// ID check does (identity/sanad.ts): the one-time state is hashed, unanswered trips expire, and the
// website's language rides at the end of the state (lib/webReturn.ts).

const STATE_TTL_MS = 15 * 60 * 1000;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** The company this account acts for, if it verified one. */
export const companyOf = (userId: string) => prisma.company.findUnique({ where: { userId } });

/** Business endpoints are for verified companies only. */
export async function requireCompany(user: User): Promise<Company> {
  const company = await companyOf(user.id);
  if (!company) throw new ApiError(403, 'FORBIDDEN', 'Verify your company with Sanad for Business first');
  return company;
}

export const toApiCompany = (company: Company) => ({
  id: company.id,
  registrationNo: company.registrationNo,
  legalName: company.legalName,
  activity: company.activity,
  registeredYear: company.registeredYear,
  signatoryName: company.signatoryName,
  signatoryTitle: company.signatoryTitle,
  city: company.city,
  verifiedAt: company.verifiedAt.toISOString(),
});

type Start = { purpose: 'verify' } | { purpose: 'sign'; rfpId: string; version: number; company: Company };

/** Where to send the person to approve in Sanad for Business. */
export async function startBusinessCheck(user: User, start: Start, callbackUrl: string, site?: string) {
  const provider = businessSanad();
  if (!provider) throw new ApiError(503, 'SANAD_UNAVAILABLE', 'Sanad for Business is coming soon');
  const state = randomBytes(32).toString('base64url') + (site ? `.${site}` : '');
  const known = start.purpose === 'sign' ? start.company : await companyOf(user.id);
  await prisma.$transaction([
    // An earlier trip never finished is replaced.
    prisma.businessCheck.deleteMany({ where: { userId: user.id, outcome: null } }),
    prisma.businessCheck.create({
      data: {
        userId: user.id,
        purpose: start.purpose,
        rfpId: start.purpose === 'sign' ? start.rfpId : null,
        version: start.purpose === 'sign' ? start.version : null,
        stateHash: sha256(state),
        consentAt: new Date(),
      },
    }),
  ]);
  return provider.authorizeUrl(state, callbackUrl, known?.registrationNo);
}

export type BusinessOutcome =
  | 'verified'
  | 'signed'
  | 'cancelled'
  | 'expired'
  | 'company_used' // this company is verified on another account
  | 'other_company' // this account already acts for another company
  | 'inactive' // the company is suspended or struck off
  | 'wrong_company' // signing: the signatory isn't this company's
  | 'failed';

/** Sanad for Business's answer for one trip: the outcome, and what the trip was for (the way back). */
type Finished = { outcome: BusinessOutcome; purpose?: 'verify' | 'sign'; rfpId?: string };

export async function finishBusinessCheck(answer: { state?: string; code?: string; error?: string }, callbackUrl: string): Promise<Finished> {
  const provider = businessSanad();
  if (!provider || !answer.state) return { outcome: 'expired' };
  const check = await prisma.businessCheck.findUnique({ where: { stateHash: sha256(answer.state) } });
  if (!check || check.outcome || Date.now() - check.createdAt.getTime() > STATE_TTL_MS) return { outcome: 'expired' };

  const done = async (outcome: BusinessOutcome) => {
    await prisma.businessCheck.update({ where: { id: check.id }, data: { outcome, stateHash: null, decidedAt: new Date() } });
    return { outcome, purpose: check.purpose, rfpId: check.rfpId ?? undefined };
  };
  if (answer.error || !answer.code) return done('cancelled');

  let record: CompanyRecord;
  try {
    record = await provider.exchange(answer.code, callbackUrl);
  } catch (error) {
    logger.error({ err: error }, 'Sanad for Business exchange failed');
    return done('failed');
  }
  if (record.status !== 'active') return done('inactive');
  return done(check.purpose === 'verify' ? await verify(check.userId, record) : await sign(check.userId, check.rfpId, check.version, record));
}

async function verify(userId: string, record: CompanyRecord): Promise<BusinessOutcome> {
  const [mine, same] = await Promise.all([companyOf(userId), prisma.company.findUnique({ where: { registrationNo: record.registrationNo } })]);
  if (mine && mine.registrationNo !== record.registrationNo) return 'other_company';
  if (same?.userId && same.userId !== userId) return 'company_used';
  const details = {
    legalName: record.legalName,
    activity: record.activity,
    registeredYear: record.registeredYear ?? null,
    signatoryName: record.signatoryName,
    signatoryTitle: record.signatoryTitle,
    city: record.city,
    providerRef: record.providerRef,
    verifiedAt: new Date(),
    userId,
  };
  // A company verified before (a re-check, or after its account left): its details are brought up to date.
  await prisma.company.upsert({ where: { registrationNo: record.registrationNo }, create: { registrationNo: record.registrationNo, ...details }, update: details });
  return 'verified';
}

async function sign(userId: string, rfpId: string | null, version: number | null, record: CompanyRecord): Promise<BusinessOutcome> {
  const company = await companyOf(userId);
  const contract = rfpId ? await prisma.rfpContract.findUnique({ where: { rfpId }, include: { rfp: { include: { awardedBid: true } } } }) : null;
  if (!company || !contract || version == null) return 'failed';
  if (record.registrationNo !== company.registrationNo) return 'wrong_company';
  const side = contract.rfp.companyId === company.id ? 'requester' : contract.rfp.awardedBid?.companyId === company.id ? 'vendor' : undefined;
  if (!side) return 'failed';
  const signedBy = `${record.signatoryName} (${record.signatoryTitle})`;
  // Only the version that was on the table when the trip started is signed: a new version since then wins.
  const { count } = await prisma.rfpContract.updateMany({
    where: { id: contract.id, version, [`${side}SignedAt`]: null },
    data: side === 'requester' ? { requesterSignedAt: new Date(), requesterSignedBy: signedBy } : { vendorSignedAt: new Date(), vendorSignedBy: signedBy },
  });
  return count || (side === 'requester' ? contract.requesterSignedAt : contract.vendorSignedAt) ? 'signed' : 'failed';
}
