import type { BusinessFile, Company, Rfp, RfpBid, RfpContract, RfpInvite, RfpQuestion } from '../../generated/prisma/client';
import { prisma } from '../../db';
import { ApiError } from '../../lib/errors';
import { bidsOpen, canSeeRfp, toApiFile } from './files';

// Business RFPs (web-app/PLAN.md W10): what the API sends back, and the rules about who sees what.
//
// * An RFP is seen by its company, by every verified company when it's open to all, by the companies it
//   invited, and by any company that bid on it (files.ts canSeeRfp).
// * Bids are sealed: before the deadline nobody but the bidder sees a bid, the requester included; the
//   board shows only how many there are. After it, the requester sees them all; a bidder only ever its own.
// * Once awarded, only the two parties see who won, for how much and why.

/** RFP-2027-0142: the year it was posted and its number. */
export const rfpCode = (rfp: Pick<Rfp, 'number' | 'createdAt'>) => `RFP-${rfp.createdAt.getUTCFullYear()}-${String(rfp.number).padStart(4, '0')}`;

export type RfpPhase = 'open' | 'closed' | 'awarded' | 'cancelled';

/** open: taking bids; closed: past the deadline, waiting for the award. */
export function phaseOf(rfp: Pick<Rfp, 'status' | 'closesAt'>, now = new Date()): RfpPhase {
  if (rfp.status !== 'open') return rfp.status;
  return bidsOpen(rfp, now) ? 'closed' : 'open';
}

/** A company's bid that counts: not replaced by a newer one, not withdrawn. */
export const liveBid = { replacedAt: null, withdrawnAt: null } as const;

/** What an RFP's page needs to load with it. */
export const rfpInclude = {
  company: true,
  invites: true,
  files: { orderBy: { createdAt: 'asc' as const } },
  questions: { orderBy: { createdAt: 'asc' as const } },
  awardedBid: { include: { company: true } },
};
export type FullRfp = Rfp & {
  company: Company;
  invites: RfpInvite[];
  files: BusinessFile[];
  questions: RfpQuestion[];
  awardedBid: (RfpBid & { company: Company }) | null;
};

/** The RFP by id, if this company may see it; else NOT_FOUND (never "forbidden": nothing about it leaks). */
export async function visibleRfp(id: string, company: Company): Promise<FullRfp> {
  const rfp = await prisma.rfp.findUnique({ where: { id }, include: rfpInclude });
  if (!rfp || !(await canSeeRfp(rfp, company))) throw new ApiError(404, 'NOT_FOUND', 'No such RFP');
  return rfp;
}

const toApiBidOwn = (bid: RfpBid & { files: BusinessFile[] }) => ({
  id: bid.id,
  priceFils: bid.priceFils,
  deliveryDays: bid.deliveryDays,
  validUntil: bid.validUntil.toISOString(),
  note: bid.note,
  files: bid.files.map(toApiFile),
  submittedAt: bid.createdAt.toISOString(),
});

/** One RFP on the board. */
export function toApiRfpSummary(rfp: Rfp & { company: Company }, me: Company, bidCount: number, myBid?: { id: string } | null) {
  return {
    id: rfp.id,
    code: rfpCode(rfp),
    title: rfp.title,
    category: rfp.category,
    summary: rfp.summary,
    company: { name: rfp.company.legalName, city: rfp.company.city },
    budgetMinFils: rfp.budgetMinFils,
    budgetMaxFils: rfp.budgetMaxFils,
    deliveryPlace: rfp.deliveryPlace,
    closesAt: rfp.closesAt.toISOString(),
    openToAll: rfp.openToAll,
    phase: phaseOf(rfp),
    bidCount,
    mine: rfp.companyId === me.id,
    /** This company has a bid in (sealed, so nothing more). */
    bidding: !!myBid,
    createdAt: rfp.createdAt.toISOString(),
  };
}

/** One RFP's page, as this company may see it. */
export async function toApiRfp(rfp: FullRfp, me: Company) {
  const mine = rfp.companyId === me.id;
  const [bidCount, myBid] = await Promise.all([
    prisma.rfpBid.count({ where: { rfpId: rfp.id, ...liveBid } }),
    mine ? null : prisma.rfpBid.findFirst({ where: { rfpId: rfp.id, companyId: me.id, ...liveBid }, include: { files: true } }),
  ]);
  const winner = rfp.awardedBid;
  const party = mine || winner?.companyId === me.id;
  return {
    ...toApiRfpSummary(rfp, me, bidCount, myBid),
    details: rfp.details,
    // Only its own company sees whom it invited.
    ...(mine && { invites: rfp.invites.map(i => i.registrationNo) }),
    files: rfp.files.map(toApiFile),
    // Answers are shared with everyone; a question nobody answered yet only with the requester and whoever asked.
    questions: rfp.questions
      .filter(q => mine || q.answer || q.companyId === me.id)
      .map(q => ({
        id: q.id,
        question: q.question,
        answer: q.answer,
        askedAt: q.createdAt.toISOString(),
        answeredAt: q.answeredAt?.toISOString() ?? null,
        mine: q.companyId === me.id,
      })),
    myBid: myBid ? toApiBidOwn(myBid) : null,
    award:
      winner && rfp.awardedAt
        ? party
          ? {
              companyName: winner.company.legalName,
              priceFils: winner.priceFils,
              deliveryDays: winner.deliveryDays,
              reason: rfp.awardReason,
              decidedBy: rfp.awardedByName,
              decidedAt: rfp.awardedAt.toISOString(),
              youWon: winner.companyId === me.id,
            }
          : { youWon: false, decidedAt: rfp.awardedAt.toISOString() }
        : null,
  };
}

/** The bids the requester compares after the deadline, each with its company's record on Madmoon Deals. */
export async function toApiBids(rfp: FullRfp, bids: (RfpBid & { company: Company; files: BusinessFile[] })[]) {
  return Promise.all(
    bids.map(async bid => ({
      ...toApiBidOwn(bid),
      company: {
        name: bid.company.legalName,
        registrationNo: bid.company.registrationNo,
        city: bid.company.city,
        verifiedAt: bid.company.verifiedAt.toISOString(),
        // Contracts both sides signed through Madmoon Deals.
        contractsDone: await prisma.rfpContract.count({
          where: { requesterSignedAt: { not: null }, vendorSignedAt: { not: null }, rfp: { awardedBid: { companyId: bid.companyId } } },
        }),
      },
      shortlisted: bid.shortlisted,
      awarded: rfp.awardedBidId === bid.id,
    })),
  );
}

export type Side = 'requester' | 'vendor';

/** The awarded RFP's contract and which side this company is on; NOT_FOUND for anyone else. */
export async function contractFor(rfpId: string, me: Company) {
  const rfp = await prisma.rfp.findUnique({
    where: { id: rfpId },
    include: { company: true, awardedBid: { include: { company: true } }, contract: { include: { files: { orderBy: { version: 'desc' } } } } },
  });
  const side: Side | undefined = rfp?.companyId === me.id ? 'requester' : rfp?.awardedBid?.companyId === me.id ? 'vendor' : undefined;
  if (!rfp || !side || !rfp.contract || !rfp.awardedBid) throw new ApiError(404, 'NOT_FOUND', 'No contract for you here');
  return { rfp, side, contract: rfp.contract, winner: rfp.awardedBid };
}

export const contractComplete = (c: Pick<RfpContract, 'requesterSignedAt' | 'vendorSignedAt'>) => !!c.requesterSignedAt && !!c.vendorSignedAt;

export function toApiContract({ rfp, side, contract, winner }: Awaited<ReturnType<typeof contractFor>>) {
  return {
    rfpId: rfp.id,
    code: rfpCode(rfp),
    title: rfp.title,
    you: side,
    version: contract.version,
    complete: contractComplete(contract),
    sentAt: contract.createdAt.toISOString(),
    award: {
      priceFils: winner.priceFils,
      deliveryDays: winner.deliveryDays,
      reason: rfp.awardReason,
      decidedBy: rfp.awardedByName,
      decidedAt: rfp.awardedAt?.toISOString() ?? null,
    },
    requester: {
      name: rfp.company.legalName,
      signatory: `${rfp.company.signatoryName} (${rfp.company.signatoryTitle})`,
      signedAt: contract.requesterSignedAt?.toISOString() ?? null,
      signedBy: contract.requesterSignedBy,
    },
    vendor: {
      name: winner.company.legalName,
      signatory: `${winner.company.signatoryName} (${winner.company.signatoryTitle})`,
      signedAt: contract.vendorSignedAt?.toISOString() ?? null,
      signedBy: contract.vendorSignedBy,
    },
    changes: contract.changesRequestedAt
      ? { by: contract.changesRequestedBy as Side, note: contract.changesNote ?? '', at: contract.changesRequestedAt.toISOString() }
      : null,
    // Every version, newest first.
    files: contract.files.map(toApiFile),
  };
}
