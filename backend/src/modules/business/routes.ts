import { Router, type Request } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../../db';
import { env } from '../../env';
import { ApiError } from '../../lib/errors';
import { browserPage, type PageMessage } from '../../lib/page';
import { publicUrl } from '../../lib/publicUrl';
import { perUser } from '../../lib/rateLimit';
import { privateStorage } from '../../lib/storage';
import { webReturnFor, websiteLang, websitePage } from '../../lib/webReturn';
import { currentUser, requireCustomer } from '../auth/requireUser';
import { companyOf, finishBusinessCheck, requireCompany, startBusinessCheck, toApiCompany, type BusinessOutcome } from './companies';
import { CONTENT_TYPES, MAX_FILE_BYTES, canRead, ownUnattached, saveFile, toApiFile, type FileKind } from './files';
import {
  contractComplete,
  contractFor,
  liveBid,
  phaseOf,
  rfpInclude,
  toApiBids,
  toApiContract,
  toApiRfp,
  toApiRfpSummary,
  visibleRfp,
} from './rfps';
import { businessSanad } from './sanadBusiness';

// Business RFPs (web-app/PLAN.md W10, docs/API.md → Business RFPs). Requests for proposals between
// registered Jordanian companies: verify the company with Sanad for Business, post an RFP, bid sealed,
// compare the bids after the deadline, award one, and sign the contract. The website shows them on a
// computer only; the rules are all here.

export const businessRoutes = Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_FILS = 2_000_000_000; // 2,000,000 JOD: what an integer column holds, with room to spare
const fils = z.number().int().min(1000).max(MAX_FILS);
const line = (max: number) => z.string().trim().min(3).max(max);
const id = z.string().min(1).max(40);
const consent = z.object({ consent: z.literal(true, { error: 'consent: agree first' }) });

// Sanad for Business sends the person back here.
const callbackUrl = (req: Request) => publicUrl(req, '/v1/business/sanad/callback');

const createLimit = perUser('rfp-create', { limit: 20, minutes: 24 * 60, message: 'Too many RFPs today: try again tomorrow', onlySuccessful: true });
const bidLimit = perUser('rfp-bid', { limit: 60, minutes: 60, message: 'Too many changes: wait a little' });
const questionLimit = perUser('rfp-question', { limit: 30, minutes: 60, message: 'Too many questions: wait a little' });
const fileLimit = perUser('rfp-file', { limit: 60, minutes: 60, message: 'Too many files: wait a little' });
const sanadLimit = perUser('rfp-sanad', { limit: 20, minutes: 60, message: 'Too many tries: wait a little' });

const me = async (locals: Express.Locals) => requireCompany(currentUser(locals));
const param = (req: Request, name: string) => id.parse(req.params[name]);

// ---- the company

/** Is this account a verified company, and can it verify now (Sanad for Business switched on)? */
businessRoutes.get('/business/me', ...requireCustomer, async (_req, res) => {
  const company = await companyOf(currentUser(res.locals).id);
  res.set('Cache-Control', 'no-store').json({ company: company ? toApiCompany(company) : null, sanadAvailable: !!businessSanad() });
});

/** Starts the check: the website opens `redirectUrl` (Sanad for Business). */
businessRoutes.post('/business/verify', ...requireCustomer, ...sanadLimit, async (req, res) => {
  consent.parse(req.body ?? {});
  res.json({ redirectUrl: await startBusinessCheck(currentUser(res.locals), { purpose: 'verify' }, callbackUrl(req), webReturnFor(req)) });
});

/** "Withdraw": this account stops acting for the company. Its RFPs, bids and contracts stay on record. */
businessRoutes.delete('/business/me', ...requireCustomer, async (_req, res) => {
  const company = await me(res.locals);
  await prisma.company.update({ where: { id: company.id }, data: { userId: null } });
  res.status(204).end();
});

/** Sanad for Business's answer: back to the website's page for what was asked (W1.5's fixed pages). */
businessRoutes.get('/business/sanad/callback', async (req, res) => {
  const text = (key: string) => (typeof req.query[key] === 'string' ? (req.query[key] as string) : undefined);
  const { outcome, purpose, rfpId } = await finishBusinessCheck({ state: text('state'), code: text('code'), error: text('error') }, callbackUrl(req));
  const lang = websiteLang(text('state')?.split('.')[1]);
  res.set('Cache-Control', 'no-store');
  if (lang) {
    const page = purpose === 'sign' && rfpId ? `/business/rfps/${encodeURIComponent(rfpId)}/contract` : '/business/verify';
    return void res.redirect(303, `${websitePage(lang, page)}?sanad=${outcome}`);
  }
  res.status(outcome === 'verified' || outcome === 'signed' ? 200 : 400).type('html').send(browserPage(MESSAGES[outcome]));
});

const MESSAGES: Record<BusinessOutcome, PageMessage> = {
  verified: { ar: 'تم توثيق شركتك. ارجع إلى موقع مضمون ديلز.', en: 'Your company is verified. Go back to the Madmoon Deals website.' },
  signed: { ar: 'تم توقيع العقد. ارجع إلى موقع مضمون ديلز.', en: 'The contract is signed. Go back to the Madmoon Deals website.' },
  cancelled: { ar: 'تم الإلغاء. يمكنك المحاولة مرة أخرى من الموقع.', en: 'Cancelled. You can try again from the website.' },
  expired: { ar: 'انتهت صلاحية هذا الرابط. ابدأ من جديد في الموقع.', en: 'This link has expired. Start again on the website.' },
  company_used: { ar: 'هذه الشركة موثقة على حساب آخر.', en: 'This company is verified on another account.' },
  other_company: { ar: 'هذا الحساب يمثل شركة أخرى.', en: 'This account already acts for another company.' },
  inactive: { ar: 'لا يمكن توثيق شركة موقوفة أو مشطوبة.', en: "A suspended or struck-off company can't be verified." },
  wrong_company: { ar: 'المفوض بالتوقيع ليس من هذه الشركة.', en: "The signatory isn't this company's." },
  failed: { ar: 'تعذر التحقق مع سند. حاول لاحقاً.', en: "We couldn't check with Sanad. Please try later." },
};

// ---- files

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1 } }).single('file');

/** A document, before the RFP, bid or contract version it goes with is sent. */
businessRoutes.post('/business/files', ...requireCustomer, ...fileLimit, upload, async (req, res) => {
  const company = await me(res.locals);
  if (!req.file) throw new ApiError(422, 'VALIDATION', 'Missing file field "file"');
  res.status(201).json(toApiFile(await saveFile(company, req.file)));
});

/** A document's bytes, for whoever may read it (files.ts canRead); NOT_FOUND for anyone else. */
businessRoutes.get('/business/files/:fileId', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const file = await prisma.businessFile.findUnique({ where: { id: param(req, 'fileId') } });
  if (!file || !(await canRead(file, company))) throw new ApiError(404, 'NOT_FOUND', 'No such file');
  const data = await privateStorage.read(file.ref);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'No such file');
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  res
    .set({
      'Content-Type': CONTENT_TYPES[file.kind as FileKind]?.[extension] ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename="file.${extension}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(data);
});

// ---- RFPs

const views = z.enum(['open', 'mine', 'bids']).default('open');

/** The board: `open` every RFP this company can see, `mine` its own, `bids` the ones it bid on. Newest first. */
businessRoutes.get('/business/rfps', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const view = views.parse(req.query.view);
  const seen = {
    OR: [
      { companyId: company.id },
      {
        status: { not: 'cancelled' as const },
        OR: [{ openToAll: true }, { invites: { some: { registrationNo: company.registrationNo } } }, { bids: { some: { companyId: company.id } } }],
      },
    ],
  };
  const where = view === 'mine' ? { companyId: company.id } : view === 'bids' ? { bids: { some: { companyId: company.id } } } : seen;
  const rfps = await prisma.rfp.findMany({ where, include: { company: true }, orderBy: { createdAt: 'desc' }, take: 100 });
  const ids = rfps.map(r => r.id);
  const [counts, mine] = await Promise.all([
    prisma.rfpBid.groupBy({ by: ['rfpId'], where: { rfpId: { in: ids }, ...liveBid }, _count: true }),
    prisma.rfpBid.findMany({ where: { rfpId: { in: ids }, companyId: company.id, ...liveBid }, select: { id: true, rfpId: true } }),
  ]);
  const countOf = new Map(counts.map(c => [c.rfpId, c._count]));
  const myBidOf = new Map(mine.map(b => [b.rfpId, b]));
  res.set('Cache-Control', 'no-store').json({ rfps: rfps.map(r => toApiRfpSummary(r, company, countOf.get(r.id) ?? 0, myBidOf.get(r.id))) });
});

const registrationNo = z.string().trim().regex(/^\d{9}$/, 'a 9-digit national number');

const newRfp = z
  .object({
    title: line(120),
    category: z.enum(['it', 'construction', 'office', 'logistics', 'marketing', 'other']),
    summary: line(300),
    details: z.string().trim().max(5000).default(''),
    budgetMinFils: fils.optional(),
    budgetMaxFils: fils.optional(),
    deliveryPlace: line(200),
    closesAt: z.iso.datetime({ offset: true }).transform(s => new Date(s)),
    openToAll: z.boolean(),
    invites: z.array(registrationNo).max(50).default([]),
    fileIds: z.array(id).min(1, 'fileIds: add the RFP document').max(10),
  })
  .refine(b => b.budgetMinFils === undefined || b.budgetMaxFils === undefined || b.budgetMinFils <= b.budgetMaxFils, {
    message: 'budgetMaxFils: at least the lowest budget',
    path: ['budgetMaxFils'],
  })
  .refine(b => b.openToAll || b.invites.length > 0, { message: 'invites: invite at least one company', path: ['invites'] });

businessRoutes.post('/business/rfps', ...requireCustomer, ...createLimit, async (req, res) => {
  const company = await me(res.locals);
  const body = newRfp.parse(req.body);
  const now = Date.now();
  if (body.closesAt.getTime() < now + env.RFP_MIN_NOTICE_SECONDS * 1000 || body.closesAt.getTime() > now + 180 * DAY_MS)
    throw new ApiError(422, 'VALIDATION', 'closesAt: at least a day ahead, at most 180 days');
  const invites = body.openToAll ? [] : [...new Set(body.invites)].filter(n => n !== company.registrationNo);
  if (!body.openToAll && invites.length === 0) throw new ApiError(422, 'VALIDATION', 'invites: invite at least one other company');
  const rfp = await prisma.$transaction(async tx => {
    const files = await ownUnattached(tx, company, body.fileIds, 'fileIds', ['pdf', 'word', 'excel']);
    const created = await tx.rfp.create({
      data: {
        companyId: company.id,
        title: body.title,
        category: body.category,
        summary: body.summary,
        details: body.details,
        budgetMinFils: body.budgetMinFils ?? null,
        budgetMaxFils: body.budgetMaxFils ?? null,
        deliveryPlace: body.deliveryPlace,
        closesAt: body.closesAt,
        openToAll: body.openToAll,
        invites: { create: invites.map(n => ({ registrationNo: n })) },
      },
    });
    await tx.businessFile.updateMany({ where: { id: { in: files.map(f => f.id) } }, data: { rfpId: created.id } });
    return tx.rfp.findUniqueOrThrow({ where: { id: created.id }, include: rfpInclude });
  });
  res.status(201).json(await toApiRfp(rfp, company));
});

businessRoutes.get('/business/rfps/:rfpId', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  res.set('Cache-Control', 'no-store').json(await toApiRfp(await visibleRfp(param(req, 'rfpId'), company), company));
});

// ---- questions and answers

businessRoutes.post('/business/rfps/:rfpId/questions', ...requireCustomer, ...questionLimit, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const { question } = z.object({ question: line(1000) }).parse(req.body);
  if (rfp.companyId === company.id) throw new ApiError(422, 'VALIDATION', 'question: you posted this RFP');
  if (phaseOf(rfp) !== 'open') throw new ApiError(422, 'VALIDATION', 'question: bidding has closed');
  await prisma.rfpQuestion.create({ data: { rfpId: rfp.id, companyId: company.id, question } });
  res.status(201).json(await toApiRfp(await visibleRfp(rfp.id, company), company));
});

businessRoutes.post('/business/rfps/:rfpId/questions/:questionId/answer', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const { answer } = z.object({ answer: line(2000) }).parse(req.body);
  const question = rfp.questions.find(q => q.id === req.params.questionId);
  if (rfp.companyId !== company.id || !question) throw new ApiError(404, 'NOT_FOUND', 'No such question');
  if (rfp.status !== 'open') throw new ApiError(422, 'VALIDATION', 'answer: this RFP was awarded');
  await prisma.rfpQuestion.update({ where: { id: question.id }, data: { answer, answeredAt: new Date() } });
  res.json(await toApiRfp(await visibleRfp(rfp.id, company), company));
});

// ---- sealed bids

const newBid = z.object({
  priceFils: fils,
  deliveryDays: z.number().int().min(1).max(730),
  validUntil: z.iso.datetime({ offset: true }).transform(s => new Date(s)),
  note: z.string().trim().max(2000).default(''),
  fileIds: z.array(id).min(1, 'fileIds: add your proposal').max(5),
});

/** My bid: sent, or changed (the old one is kept, marked replaced). Only before the deadline. */
businessRoutes.put('/business/rfps/:rfpId/bid', ...requireCustomer, ...bidLimit, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const body = newBid.parse(req.body);
  if (rfp.companyId === company.id) throw new ApiError(403, 'FORBIDDEN', "You can't bid on your own RFP");
  if (body.validUntil <= rfp.closesAt || body.validUntil.getTime() > rfp.closesAt.getTime() + 365 * DAY_MS)
    throw new ApiError(422, 'VALIDATION', 'validUntil: after the deadline, within a year of it');
  const bid = await prisma.$transaction(async tx => {
    // Inside the transaction, so a bid can't slip in after the deadline or two at once.
    await tx.$queryRaw`SELECT id FROM "Rfp" WHERE id = ${rfp.id} FOR UPDATE`;
    const fresh = await tx.rfp.findUniqueOrThrow({ where: { id: rfp.id } });
    if (phaseOf(fresh) !== 'open') throw new ApiError(422, 'VALIDATION', 'Bidding has closed');
    const current = await tx.rfpBid.findFirst({ where: { rfpId: rfp.id, companyId: company.id, ...liveBid }, include: { files: true } });
    // Files kept from the bid being changed are copied onto the new one; the rest must be new uploads.
    const kept = current?.files.filter(f => body.fileIds.includes(f.id)) ?? [];
    const added = await ownUnattached(tx, company, body.fileIds.filter(f => !kept.some(k => k.id === f)), 'fileIds', ['pdf', 'word', 'excel', 'powerpoint']);
    if (current) await tx.rfpBid.update({ where: { id: current.id }, data: { replacedAt: new Date() } });
    const created = await tx.rfpBid.create({
      data: { rfpId: rfp.id, companyId: company.id, priceFils: body.priceFils, deliveryDays: body.deliveryDays, validUntil: body.validUntil, note: body.note },
    });
    await tx.businessFile.updateMany({ where: { id: { in: added.map(f => f.id) } }, data: { bidId: created.id } });
    for (const f of kept)
      await tx.businessFile.create({ data: { companyId: company.id, name: f.name, sizeBytes: f.sizeBytes, kind: f.kind, ref: f.ref, bidId: created.id } });
    return created;
  });
  res.status(200).json({ ...(await toApiRfp(await visibleRfp(rfp.id, company), company)), bidId: bid.id });
});

businessRoutes.delete('/business/rfps/:rfpId/bid', ...requireCustomer, ...bidLimit, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  if (phaseOf(rfp) !== 'open') throw new ApiError(422, 'VALIDATION', 'Bidding has closed');
  const { count } = await prisma.rfpBid.updateMany({ where: { rfpId: rfp.id, companyId: company.id, ...liveBid }, data: { withdrawnAt: new Date() } });
  if (!count) throw new ApiError(404, 'NOT_FOUND', 'You have no bid here');
  res.json(await toApiRfp(await visibleRfp(rfp.id, company), company));
});

/** The requester: every bid, once the deadline has passed (sealed before). A bidder: its own. */
businessRoutes.get('/business/rfps/:rfpId/bids', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const mine = rfp.companyId === company.id;
  if (mine && phaseOf(rfp) === 'open') throw new ApiError(403, 'FORBIDDEN', 'Bids stay sealed until the deadline');
  const bids = await prisma.rfpBid.findMany({
    where: { rfpId: rfp.id, ...liveBid, ...(!mine && { companyId: company.id }) },
    include: { company: true, files: true },
    orderBy: { priceFils: 'asc' },
  });
  res.set('Cache-Control', 'no-store').json({ bids: await toApiBids(rfp, bids) });
});

businessRoutes.post('/business/rfps/:rfpId/bids/:bidId/shortlist', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const { shortlisted } = z.object({ shortlisted: z.boolean() }).parse(req.body);
  if (rfp.companyId !== company.id || phaseOf(rfp) !== 'closed') throw new ApiError(404, 'NOT_FOUND', 'No such bid');
  const { count } = await prisma.rfpBid.updateMany({ where: { id: param(req, 'bidId'), rfpId: rfp.id, ...liveBid }, data: { shortlisted } });
  if (!count) throw new ApiError(404, 'NOT_FOUND', 'No such bid');
  res.status(204).end();
});

// ---- the award and the contract

/** Award one bid, with the reason and the contract (a PDF). The others learn it was awarded, never to whom or for how much. */
businessRoutes.post('/business/rfps/:rfpId/award', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const rfp = await visibleRfp(param(req, 'rfpId'), company);
  const body = z.object({ bidId: id, reason: line(500), contractFileId: id }).parse(req.body);
  if (rfp.companyId !== company.id) throw new ApiError(404, 'NOT_FOUND', 'No such RFP');
  if (phaseOf(rfp) !== 'closed') throw new ApiError(422, 'VALIDATION', rfp.status === 'open' ? 'Bids stay sealed until the deadline' : 'This RFP was already awarded');
  await prisma.$transaction(async tx => {
    const bid = await tx.rfpBid.findFirst({ where: { id: body.bidId, rfpId: rfp.id, ...liveBid } });
    if (!bid) throw new ApiError(422, 'VALIDATION', 'bidId: one of the bids on this RFP');
    const [file] = await ownUnattached(tx, company, [body.contractFileId], 'contractFileId', ['pdf']);
    // Only one award, even with two tabs.
    const { count } = await tx.rfp.updateMany({
      where: { id: rfp.id, status: 'open', awardedBidId: null },
      data: { status: 'awarded', awardedBidId: bid.id, awardReason: body.reason, awardedAt: new Date(), awardedByName: `${company.signatoryName} (${company.signatoryTitle})` },
    });
    if (!count) throw new ApiError(422, 'VALIDATION', 'This RFP was already awarded');
    const contract = await tx.rfpContract.create({ data: { rfpId: rfp.id } });
    await tx.businessFile.update({ where: { id: file!.id }, data: { contractId: contract.id, version: 1 } });
  });
  res.json(toApiContract(await contractFor(rfp.id, company)));
});

businessRoutes.get('/business/rfps/:rfpId/contract', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  res.set('Cache-Control', 'no-store').json(toApiContract(await contractFor(param(req, 'rfpId'), company)));
});

/** Either side sends a new version (a PDF): both signatures start again. */
businessRoutes.post('/business/rfps/:rfpId/contract/version', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const found = await contractFor(param(req, 'rfpId'), company);
  const { fileId } = z.object({ fileId: id }).parse(req.body);
  if (contractComplete(found.contract)) throw new ApiError(422, 'VALIDATION', 'Both sides have signed: the contract is final');
  await prisma.$transaction(async tx => {
    const [file] = await ownUnattached(tx, company, [fileId], 'fileId', ['pdf']);
    const { count } = await tx.rfpContract.updateMany({
      where: { id: found.contract.id, version: found.contract.version },
      data: {
        version: { increment: 1 },
        requesterSignedAt: null,
        requesterSignedBy: null,
        vendorSignedAt: null,
        vendorSignedBy: null,
        changesRequestedAt: null,
        changesRequestedBy: null,
        changesNote: null,
      },
    });
    if (!count) throw new ApiError(422, 'VALIDATION', 'The contract changed meanwhile: reload it');
    await tx.businessFile.update({ where: { id: file!.id }, data: { contractId: found.contract.id, version: found.contract.version + 1 } });
  });
  res.json(toApiContract(await contractFor(found.rfp.id, company)));
});

/** Either side asks the other for changes, with a note. */
businessRoutes.post('/business/rfps/:rfpId/contract/changes', ...requireCustomer, async (req, res) => {
  const company = await me(res.locals);
  const found = await contractFor(param(req, 'rfpId'), company);
  const { note } = z.object({ note: line(1000) }).parse(req.body);
  if (contractComplete(found.contract)) throw new ApiError(422, 'VALIDATION', 'Both sides have signed: the contract is final');
  await prisma.rfpContract.update({
    where: { id: found.contract.id },
    data: { changesRequestedAt: new Date(), changesRequestedBy: found.side, changesNote: note },
  });
  res.json(toApiContract(await contractFor(found.rfp.id, company)));
});

/** Sign this side with Sanad for Business: the website opens `redirectUrl`. */
businessRoutes.post('/business/rfps/:rfpId/contract/sign', ...requireCustomer, ...sanadLimit, async (req, res) => {
  const company = await me(res.locals);
  consent.parse(req.body ?? {});
  const found = await contractFor(param(req, 'rfpId'), company);
  const signed = found.side === 'requester' ? found.contract.requesterSignedAt : found.contract.vendorSignedAt;
  if (signed) throw new ApiError(422, 'VALIDATION', 'Your side has signed this version');
  const start = { purpose: 'sign' as const, rfpId: found.rfp.id, version: found.contract.version, company };
  res.json({ redirectUrl: await startBusinessCheck(currentUser(res.locals), start, callbackUrl(req), webReturnFor(req)) });
});
