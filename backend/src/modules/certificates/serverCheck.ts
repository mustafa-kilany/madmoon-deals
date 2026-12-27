import { prisma } from '../../db';
import type { Prisma } from '../../generated/prisma/client';
import { reportError } from '../../lib/errorReporter';
import { logger } from '../../lib/logger';
import { privateStorage } from '../../lib/storage';
import { queueRiskCheck } from '../risk/triggers';
import { ocrIsBusy } from './paddleOcr';
import { judge, readProof } from './service';

// A seller's computer read the proof photo and passed it, so the listing could go up at once
// (service.ts). A computer the seller controls can say anything, so the server reads the same photo
// afterwards, when no seller is waiting for the reader:
//  * it agrees: buyers see "Device details checked" (or the shop's report) from now on;
//  * it doesn't: the listing goes off the shelves and to staff (the dashboard's Test certificates).
//    Not on a listing yet: the check fails, and can't be published with.
//
// The rows themselves are the queue, not the Job table: a reading takes seconds, and pushes and
// emails would wait behind it. Several servers are safe: each row is taken by one.

/** A server that stops halfway: another takes the photo over after this. Also the wait after an error. */
const LEASE_MS = 5 * 60_000;
const MAX_TRIES = 5;

/** What staff look at (admin/queues.ts): the server read it (or can't), and nobody has judged it yet. */
export const forStaff = {
  status: 'passed',
  stampChecked: false,
  listing: { status: { in: ['active', 'reserved'] } },
  OR: [{ serverCheck: { not: 'pending' } }, { serverCheckAt: null }],
} satisfies Prisma.TestCertificateWhereInput;

/** Reads one waiting photo. False when there is none. */
export async function checkNextProof(): Promise<boolean> {
  const now = new Date();
  const [row] = await prisma.$queryRaw<{ id: string; serverCheckTries: number }[]>`
    UPDATE "TestCertificate" SET "serverCheckAt" = ${new Date(now.getTime() + LEASE_MS)}, "serverCheckTries" = "serverCheckTries" + 1
    WHERE "id" = (
      SELECT "id" FROM "TestCertificate" WHERE "serverCheck" = 'pending' AND "serverCheckAt" <= ${now}
      ORDER BY "serverCheckAt" LIMIT 1
      FOR UPDATE SKIP LOCKED)
    RETURNING "id", "serverCheckTries"`;
  if (!row) return false;
  try {
    await checkProof(row.id);
  } catch (error) {
    const last = row.serverCheckTries >= MAX_TRIES;
    logger.error({ err: error, certificate: row.id, attempt: row.serverCheckTries }, 'A proof photo couldn’t be read again');
    if (last) {
      // Our fault, not the seller's: the listing stays, without the badge, and staff look at the photo.
      await prisma.testCertificate.updateMany({ where: { id: row.id, serverCheck: 'pending' }, data: { serverCheckAt: null } });
      void reportError(error, 'server check of a proof photo');
    }
  }
  return true;
}

async function checkProof(id: string) {
  const cert = await prisma.testCertificate.findUnique({ where: { id } });
  if (cert?.serverCheck !== 'pending') return;
  const image = cert.photoUrl ? await privateStorage.read(cert.photoUrl) : undefined;
  if (!image) throw new Error('The photo is gone');
  const device = { kind: cert.kind, category: cert.category, type: cert.type, brand: cert.brand, model: cert.model ?? undefined };
  const name = cert.photoUrl.replace(/^private:/, '').replace(/\.jpg$/, '');
  const judged = await judge(image, device, await readProof(image, device), name, id);
  const agreed = judged.problems.length === 0;

  await prisma.$transaction(async tx => {
    // Publishing takes the same lock (selling/service.ts): the listing is either there now, or refused.
    const [locked] = await tx.$queryRaw<{ serverCheck: string }[]>`
      SELECT "serverCheck"::text FROM "TestCertificate" WHERE "id" = ${id} FOR UPDATE`;
    if (locked?.serverCheck !== 'pending') return; // staff were quicker
    const listing = await tx.listing.findUnique({ where: { testCertificateId: id }, select: { id: true } });
    await tx.testCertificate.update({
      where: { id },
      data: {
        ...judged,
        // Both readings, for staff and disputes.
        ocrText: agreed ? judged.ocrText : `${judged.ocrText}\n\n--- The seller's computer said ---\n${cert.ocrText}`,
        serverCheck: agreed ? 'agreed' : 'disagreed',
        serverCheckAt: null,
        ...(!agreed && { stampChecked: false, status: listing ? 'passed' : 'failed' }),
      },
    });
    if (!agreed && listing) await tx.listing.update({ where: { id: listing.id }, data: { reportHidden: true } });
  });
  if (!agreed) queueRiskCheck(cert.userId);
}

/** Every server: one photo at a time, only while no seller waits for the reader. Returns a stop function. */
export function startServerChecks(everyMs = 3000) {
  let busy = false;
  const timer = setInterval(() => {
    if (busy || ocrIsBusy()) return;
    busy = true;
    checkNextProof()
      .catch(error => logger.warn({ err: error }, 'Proof photos: couldn’t take any')) // the database is away: next time
      .finally(() => (busy = false));
  }, everyMs);
  (timer as unknown as { unref(): void }).unref();
  return () => clearInterval(timer);
}
