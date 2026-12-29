// Business RFPs (web-app/PLAN.md W10): a company verified with Sanad for Business (the fake one) posts an
// RFP; other verified companies ask, bid sealed, change and withdraw; after the deadline the requester
// compares, shortlists and awards; both sides sign the contract. And who may see what, at every step.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { prisma } from '../../db';
import { privateStorage } from '../../lib/storage';
import { newPerson, startApi, type Person } from '../../lib/testkit';

const api = startApi();
const EMAILS = ['biz.requester@example.com', 'biz.vendor@example.com', 'biz.other@example.com', 'biz.plain@example.com', 'e2e.biz.rider@madmoondeals.com'];
let requester: Person, vendor: Person, other: Person, plain: Person, rider: Person;
const regNo: Record<string, string> = {};
const PDF = Buffer.from('%PDF-1.4\n% a test document\n%%EOF\n');

const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

/** Uploads a document as `who`; answers status + body. */
async function upload(who: Person, name: string, data: Buffer = PDF) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(data)]), name);
  const r = await api.raw('/business/files', { method: 'POST', headers: { Authorization: `Bearer ${who.token}` }, body: form });
  return { status: r.status, body: await r.json() };
}
const fileId = async (who: Person, name = 'doc.pdf') => {
  const r = await upload(who, name);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.id as string;
};

/** Goes through the fake Sanad for Business: the address it sends to, optionally with another company's number. */
async function throughSanad(redirectUrl: string, swapCompany?: string) {
  const url = new URL(redirectUrl);
  if (swapCompany) url.searchParams.set('code', `fakebiz-${swapCompany}`);
  return fetch(url, { redirect: 'manual' });
}

async function verify(who: Person) {
  const r = await api.call('POST', '/business/verify', who, { consent: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await throughSanad(r.body.redirectUrl)).status, 200);
  const me = await api.call('GET', '/business/me', who);
  regNo[who.email] = me.body.company.registrationNo;
  return me.body.company;
}

const newRfp = async (who: Person, extra: Record<string, unknown> = {}) =>
  api.call('POST', '/business/rfps', who, {
    title: 'Supply and install 120 laptops',
    category: 'it',
    summary: '120 business laptops with a 3-year on-site warranty, delivered to 3 branches.',
    details: 'Intel i5 or better, 16 GB RAM, 512 GB SSD.',
    budgetMinFils: 90_000_000,
    budgetMaxFils: 110_000_000,
    deliveryPlace: 'Amman, Irbid, Aqaba',
    closesAt: days(6),
    openToAll: true,
    fileIds: [await fileId(who, 'RFP-Laptops.pdf')],
    ...extra,
  });

const bid = async (who: Person, rfpId: string, priceFils: number, fileIds?: string[]) =>
  api.call('PUT', `/business/rfps/${rfpId}/bid`, who, {
    priceFils,
    deliveryDays: 30,
    validUntil: days(60),
    note: 'Includes setup.',
    fileIds: fileIds ?? [await fileId(who, 'Proposal.pdf')],
  });

before(async () => {
  await api.ready;
  [requester, vendor, other, plain] = await Promise.all(EMAILS.slice(0, 4).map(e => newPerson(api, e)));
  rider = await newPerson(api, EMAILS[4]!, { role: 'courier' });
});

after(async () => {
  const companies = await prisma.company.findMany({ where: { OR: [{ user: { email: { in: EMAILS } } }, { registrationNo: { in: Object.values(regNo) } }] } });
  const ids = companies.map(c => c.id);
  const files = await prisma.businessFile.findMany({ where: { companyId: { in: ids } } });
  await Promise.all(files.map(f => privateStorage.remove(f.ref)));
  await prisma.businessFile.deleteMany({ where: { companyId: { in: ids } } });
  const rfps = { companyId: { in: ids } };
  await prisma.rfpContract.deleteMany({ where: { rfp: rfps } });
  await prisma.rfp.updateMany({ where: rfps, data: { awardedBidId: null } });
  await prisma.rfpBid.deleteMany({ where: { OR: [{ rfp: rfps }, { companyId: { in: ids } }] } });
  await prisma.rfpQuestion.deleteMany({ where: { rfp: rfps } });
  await prisma.rfp.deleteMany({ where: rfps });
  await prisma.company.deleteMany({ where: { id: { in: ids } } });
  await prisma.user.deleteMany({ where: { email: { in: EMAILS } } });
  api.close();
  await prisma.$disconnect();
});

let rfpId = '';
let rfpFileId = '';
let proposalId = '';

test('an account that has not verified a company sees nothing of the RFPs', async () => {
  const me = await api.call('GET', '/business/me', plain);
  assert.equal(me.status, 200);
  assert.deepEqual(me.body, { company: null, sanadAvailable: true });
  assert.equal((await api.call('GET', '/business/rfps', plain)).status, 403);
  assert.equal((await api.call('GET', '/business/me', rider)).status, 403, 'couriers only deliver');
  assert.equal((await api.call('GET', '/business/me', null)).status, 401);
});

test('a company is verified with Sanad for Business, after consent', async () => {
  assert.equal((await api.call('POST', '/business/verify', requester, {})).status, 422, 'no consent, no Sanad');
  const company = await verify(requester);
  assert.match(company.registrationNo, /^\d{9}$/);
  assert.equal(company.signatoryName, 'Omar Haddad');
  await verify(vendor);
  await verify(other);
});

test('one company, one account: another account gets "company_used"', async () => {
  const r = await api.call('POST', '/business/verify', plain, { consent: true });
  const page = await throughSanad(r.body.redirectUrl, regNo[requester.email]);
  assert.equal(page.status, 400);
  assert.match(await page.text(), /verified on another account/);
  assert.equal((await api.call('GET', '/business/me', plain)).body.company, null);
});

test('documents: PDF, Word, Excel and PowerPoint by their bytes, nothing else', async () => {
  assert.equal((await upload(requester, 'notes.pdf', Buffer.from('MZ not a pdf'))).status, 422);
  assert.equal((await upload(requester, 'renamed.docx', PDF)).status, 422, 'a PDF named .docx');
  const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(30)]);
  const word = await upload(requester, 'Annex.xlsx', zip);
  assert.equal(word.status, 201);
  assert.equal(word.body.kind, 'excel');
  assert.equal((await upload(plain, 'x.pdf')).status, 403, 'verified companies only');
});

test('posting an RFP: the deadline at least a day ahead, the document attached once', async () => {
  assert.equal((await newRfp(requester, { closesAt: days(0.5) })).status, 422);
  assert.equal((await newRfp(requester, { budgetMinFils: 5_000_000, budgetMaxFils: 1_000_000 })).status, 422);
  assert.equal((await newRfp(requester, { openToAll: false, invites: [] })).status, 422);
  const r = await newRfp(requester);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.code, /^RFP-\d{4}-\d{4}$/);
  assert.equal(r.body.phase, 'open');
  assert.equal(r.body.mine, true);
  rfpId = r.body.id;
  rfpFileId = r.body.files[0].id;
  // The same file can't go on a second RFP.
  const again = await api.call('POST', '/business/rfps', requester, { ...r.body, fileIds: [rfpFileId], closesAt: days(6) });
  assert.equal(again.status, 422);
});

test('verified companies see it on the board and can read its document; others cannot', async () => {
  const board = await api.call('GET', '/business/rfps', vendor);
  const row = board.body.rfps.find((r: { id: string }) => r.id === rfpId);
  assert.ok(row);
  assert.equal(row.mine, false);
  assert.equal(row.bidCount, 0);
  const file = await api.raw(`/business/files/${rfpFileId}`, { headers: { Authorization: `Bearer ${vendor.token}` } });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), 'application/pdf');
  assert.match(file.headers.get('content-disposition') ?? '', /attachment/);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), PDF);
  assert.equal((await api.raw(`/business/files/${rfpFileId}`, { headers: { Authorization: `Bearer ${plain.token}` } })).status, 403);
});

test('questions: answers are shared with every bidder, never who asked', async () => {
  const asked = await api.call('POST', `/business/rfps/${rfpId}/questions`, vendor, { question: 'Is a partial bid accepted?' });
  assert.equal(asked.status, 201);
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/questions`, requester, { question: 'My own?' })).status, 422);
  const before = await api.call('GET', `/business/rfps/${rfpId}`, other);
  assert.equal(before.body.questions.length, 0, 'not answered yet: only the requester and the asker');
  const forRequester = await api.call('GET', `/business/rfps/${rfpId}`, requester);
  const question = forRequester.body.questions[0];
  assert.equal(question.answer, null);
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/questions/${question.id}/answer`, vendor, { answer: 'Yes' })).status, 404);
  const answered = await api.call('POST', `/business/rfps/${rfpId}/questions/${question.id}/answer`, requester, { answer: 'No. Bids must cover all 120.' });
  assert.equal(answered.status, 200);
  const seen = (await api.call('GET', `/business/rfps/${rfpId}`, other)).body.questions;
  assert.equal(seen.length, 1);
  assert.equal(seen[0].answer, 'No. Bids must cover all 120.');
  assert.equal(seen[0].mine, false);
  assert.equal(JSON.stringify(seen).includes(regNo[vendor.email]!), false);
});

test('bids are sealed: nobody but the bidder sees one before the deadline, the requester included', async () => {
  const sent = await bid(vendor, rfpId, 99_900_000);
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal(sent.body.myBid.priceFils, 99_900_000);
  proposalId = sent.body.myBid.files[0].id;

  assert.equal((await bid(requester, rfpId, 1_000_000)).status, 403, 'not on your own RFP');
  const sealed = await api.call('GET', `/business/rfps/${rfpId}/bids`, requester);
  assert.equal(sealed.status, 403);
  assert.match(sealed.body.error.message, /sealed/);
  const detail = await api.call('GET', `/business/rfps/${rfpId}`, requester);
  assert.equal(detail.body.bidCount, 1);
  assert.equal(JSON.stringify(detail.body).includes('99900000'), false, 'no price anywhere');
  assert.equal((await api.raw(`/business/files/${proposalId}`, { headers: { Authorization: `Bearer ${requester.token}` } })).status, 404);
  assert.equal((await api.raw(`/business/files/${proposalId}`, { headers: { Authorization: `Bearer ${vendor.token}` } })).status, 200);
  // A bidder sees only its own.
  const own = await api.call('GET', `/business/rfps/${rfpId}/bids`, vendor);
  assert.equal(own.body.bids.length, 1);
});

test('a bid can be changed (the old one kept) or withdrawn until the deadline', async () => {
  const changed = await bid(vendor, rfpId, 98_400_000, [proposalId]);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.myBid.files.length, 1, 'the proposal kept');
  const rows = await prisma.rfpBid.findMany({ where: { rfpId, company: { registrationNo: regNo[vendor.email] } }, orderBy: { createdAt: 'asc' } });
  assert.equal(rows.length, 2);
  assert.ok(rows[0]!.replacedAt, 'the first bid is kept, marked replaced');
  assert.equal(rows[0]!.priceFils, 99_900_000);

  assert.equal((await bid(other, rfpId, 97_000_000)).status, 200);
  assert.equal((await api.call('DELETE', `/business/rfps/${rfpId}/bid`, other)).status, 200);
  assert.equal((await api.call('GET', `/business/rfps/${rfpId}`, requester)).body.bidCount, 1);
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/award`, requester, { bidId: rows[1]!.id, reason: 'Too early', contractFileId: await fileId(requester) })).status, 422);
});

test('after the deadline: no more bids; the requester compares, shortlists and awards one', async () => {
  await prisma.rfp.update({ where: { id: rfpId }, data: { closesAt: new Date(Date.now() - 1000) } });
  assert.equal((await bid(vendor, rfpId, 1_000_000)).status, 422, 'bidding has closed');

  const open = await api.call('GET', `/business/rfps/${rfpId}/bids`, requester);
  assert.equal(open.status, 200);
  assert.equal(open.body.bids.length, 1, 'the withdrawn bid is not there');
  const [theBid] = open.body.bids;
  assert.equal(theBid.priceFils, 98_400_000, 'the changed price');
  assert.equal(theBid.company.registrationNo, regNo[vendor.email]);
  assert.equal((await api.raw(`/business/files/${theBid.files[0].id}`, { headers: { Authorization: `Bearer ${requester.token}` } })).status, 200);

  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/bids/${theBid.id}/shortlist`, requester, { shortlisted: true })).status, 204);
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/bids/${theBid.id}/shortlist`, vendor, { shortlisted: true })).status, 404);

  const notPdf = await upload(requester, 'contract.docx', Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(30)]));
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/award`, requester, { bidId: theBid.id, reason: 'Lowest price', contractFileId: notPdf.body.id })).status, 422, 'the contract is a PDF');
  const contractFile = await fileId(requester, 'Contract.pdf');
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/award`, vendor, { bidId: theBid.id, reason: 'Mine', contractFileId: contractFile })).status, 404);
  const awarded = await api.call('POST', `/business/rfps/${rfpId}/award`, requester, { bidId: theBid.id, reason: 'Lowest compliant price', contractFileId: contractFile });
  assert.equal(awarded.status, 200, JSON.stringify(awarded.body));
  assert.equal(awarded.body.version, 1);
  assert.equal(awarded.body.you, 'requester');
  assert.equal(awarded.body.award.priceFils, 98_400_000);
  const twice = await api.call('POST', `/business/rfps/${rfpId}/award`, requester, { bidId: theBid.id, reason: 'Again', contractFileId: await fileId(requester) });
  assert.equal(twice.status, 422);
});

test('the others learn it was awarded, never to whom or for how much', async () => {
  const theirs = await api.call('GET', `/business/rfps/${rfpId}`, other);
  assert.equal(theirs.body.phase, 'awarded');
  assert.deepEqual(Object.keys(theirs.body.award).sort(), ['decidedAt', 'youWon']);
  assert.equal(theirs.body.award.youWon, false);
  const winner = await api.call('GET', `/business/rfps/${rfpId}`, vendor);
  assert.equal(winner.body.award.youWon, true);
  assert.equal(winner.body.award.priceFils, 98_400_000);
  assert.equal((await api.call('GET', `/business/rfps/${rfpId}/contract`, other)).status, 404);
});

test('the contract: changes asked, a new version clears signatures, both sign with Sanad for Business', async () => {
  const asked = await api.call('POST', `/business/rfps/${rfpId}/contract/changes`, vendor, { note: 'Please add the warranty clause.' });
  assert.equal(asked.status, 200);
  assert.deepEqual([asked.body.changes.by, asked.body.changes.note], ['vendor', 'Please add the warranty clause.']);

  // The vendor signs version 1, then the requester sends version 2: the signature is gone.
  const sign1 = await api.call('POST', `/business/rfps/${rfpId}/contract/sign`, vendor, { consent: true });
  assert.equal((await throughSanad(sign1.body.redirectUrl)).status, 200);
  assert.ok((await api.call('GET', `/business/rfps/${rfpId}/contract`, vendor)).body.vendor.signedAt);
  const v2 = await api.call('POST', `/business/rfps/${rfpId}/contract/version`, requester, { fileId: await fileId(requester, 'Contract-v2.pdf') });
  assert.equal(v2.status, 200);
  assert.equal(v2.body.version, 2);
  assert.equal(v2.body.vendor.signedAt, null);
  assert.equal(v2.body.changes, null);
  assert.equal(v2.body.files.length, 2, 'every version kept');

  // A signatory of another company can't sign for the requester.
  const wrong = await api.call('POST', `/business/rfps/${rfpId}/contract/sign`, requester, { consent: true });
  const refused = await throughSanad(wrong.body.redirectUrl, regNo[other.email]);
  assert.equal(refused.status, 400);
  assert.equal((await api.call('GET', `/business/rfps/${rfpId}/contract`, requester)).body.requester.signedAt, null);

  for (const who of [vendor, requester]) {
    const start = await api.call('POST', `/business/rfps/${rfpId}/contract/sign`, who, { consent: true });
    assert.equal(start.status, 200);
    assert.equal((await throughSanad(start.body.redirectUrl)).status, 200);
  }
  const done = await api.call('GET', `/business/rfps/${rfpId}/contract`, requester);
  assert.equal(done.body.complete, true);
  assert.match(done.body.requester.signedBy, /Omar Haddad/);
  assert.equal((await api.call('POST', `/business/rfps/${rfpId}/contract/version`, vendor, { fileId: await fileId(vendor) })).status, 422, 'final');
});

test('"only companies I invite": nobody else sees the RFP', async () => {
  const r = await newRfp(requester, { openToAll: false, invites: [regNo[other.email]] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.invites, [regNo[other.email]]);
  assert.equal((await api.call('GET', `/business/rfps/${r.body.id}`, vendor)).status, 404);
  assert.equal((await api.raw(`/business/files/${r.body.files[0].id}`, { headers: { Authorization: `Bearer ${vendor.token}` } })).status, 404);
  assert.equal((await api.call('GET', '/business/rfps', vendor)).body.rfps.some((x: { id: string }) => x.id === r.body.id), false);
  const invited = await api.call('GET', `/business/rfps/${r.body.id}`, other);
  assert.equal(invited.status, 200);
  assert.equal(invited.body.invites, undefined, 'only the requester sees whom it invited');
  assert.equal((await api.call('GET', '/business/rfps?view=mine', requester)).body.rfps.length, 2);
});

test('withdrawing: the account stops acting for the company; the records stay', async () => {
  assert.equal((await api.call('DELETE', '/business/me', other)).status, 204);
  assert.equal((await api.call('GET', '/business/rfps', other)).status, 403);
  assert.ok(await prisma.company.findUnique({ where: { registrationNo: regNo[other.email] } }));
});
