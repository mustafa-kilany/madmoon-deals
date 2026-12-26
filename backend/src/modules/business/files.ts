import { randomUUID } from 'node:crypto';
import { prisma } from '../../db';
import { ApiError } from '../../lib/errors';
import { privateStorage } from '../../lib/storage';
import type { BusinessFile, Company, Prisma } from '../../generated/prisma/client';

// The documents of Business RFPs: an RFP and its annexes, a bid's proposal, a contract. They are
// companies' business papers, so they live in private storage and only ever leave through
// GET /business/files/:id, which checks who may read each one (canRead below).

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export type FileKind = 'pdf' | 'word' | 'excel' | 'powerpoint';

const ZIP_KINDS: Record<string, FileKind> = { docx: 'word', xlsx: 'excel', pptx: 'powerpoint' };
const OLE_KINDS: Record<string, FileKind> = { doc: 'word', xls: 'excel', ppt: 'powerpoint' };

export const CONTENT_TYPES: Record<FileKind, Record<string, string>> = {
  pdf: { pdf: 'application/pdf' },
  word: { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword' },
  excel: { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel' },
  powerpoint: { pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ppt: 'application/vnd.ms-powerpoint' },
};

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

/**
 * What a file is, from its first bytes and its name together (S4: the bytes decide, never the name alone):
 * a PDF starts with "%PDF-"; Word, Excel and PowerPoint are a ZIP (.docx, .xlsx, .pptx) or the older
 * compound file (.doc, .xls, .ppt). Anything else is refused.
 */
export function fileKind(data: Buffer, name: string): FileKind | undefined {
  const extension = extensionOf(name);
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return extension === 'pdf' ? 'pdf' : undefined;
  if (data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return ZIP_KINDS[extension];
  if (data.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return OLE_KINDS[extension];
  return undefined;
}

/** The name as shown and offered on download: no folders, no control characters, at most 120 characters. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const clean = base.replace(/[\u0000-\u001f\u007f"<>|*?:]/g, '').trim();
  if (clean.length <= 120) return clean || 'file';
  const extension = extensionOf(clean);
  return `${clean.slice(0, 115 - extension.length).trim()}….${extension}`;
}

export async function saveFile(company: Company, original: { buffer: Buffer; originalname: string }) {
  // multer reads the name as latin1; browsers send UTF-8 (Arabic names).
  const name = cleanFileName(Buffer.from(original.originalname, 'latin1').toString('utf8'));
  const kind = fileKind(original.buffer, name);
  if (!kind) throw new ApiError(422, 'VALIDATION', 'file: a PDF, Word, Excel or PowerPoint file');
  const ref = await privateStorage.put(`business/${randomUUID()}.${extensionOf(name)}`, original.buffer);
  return prisma.businessFile.create({ data: { companyId: company.id, name, sizeBytes: original.buffer.length, kind, ref } });
}

export const toApiFile = (file: BusinessFile) => ({
  id: file.id,
  name: file.name,
  sizeBytes: file.sizeBytes,
  kind: file.kind as FileKind,
  ...(file.version != null && { version: file.version }),
});

/**
 * The company's own files not sent with anything yet, by id: what a new RFP, bid or contract version
 * may attach. `allowed`: the kinds this use takes. Throws VALIDATION naming the field otherwise.
 */
export async function ownUnattached(tx: Prisma.TransactionClient, company: Company, ids: string[], field: string, allowed: FileKind[]) {
  const unique = [...new Set(ids)];
  const files = await tx.businessFile.findMany({
    where: { id: { in: unique }, companyId: company.id, rfpId: null, bidId: null, contractId: null },
  });
  if (files.length !== unique.length) throw new ApiError(422, 'VALIDATION', `${field}: files you uploaded and haven't sent yet`);
  if (files.some(f => !allowed.includes(f.kind as FileKind)))
    throw new ApiError(422, 'VALIDATION', `${field}: ${allowed.join(' or ')} files only`);
  return files;
}

/** Bids are sealed until the deadline: true once the requester may open them. */
export const bidsOpen = (rfp: { closesAt: Date }, now = new Date()) => rfp.closesAt <= now;

/** Who may read a file. Anything not listed here is refused (as "not found", so nothing about it leaks). */
export async function canRead(file: BusinessFile, company: Company): Promise<boolean> {
  if (file.rfpId) {
    const rfp = await prisma.rfp.findUnique({ where: { id: file.rfpId }, include: { invites: true } });
    return !!rfp && (await canSeeRfp(rfp, company));
  }
  if (file.bidId) {
    const bid = await prisma.rfpBid.findUnique({ where: { id: file.bidId }, include: { rfp: true } });
    if (!bid) return false;
    if (bid.companyId === company.id) return true;
    // The requester, once bids are open, for bids that weren't withdrawn.
    return bid.rfp.companyId === company.id && bidsOpen(bid.rfp) && !bid.withdrawnAt;
  }
  if (file.contractId) {
    const contract = await prisma.rfpContract.findUnique({ where: { id: file.contractId }, include: { rfp: { include: { awardedBid: true } } } });
    return !!contract && [contract.rfp.companyId, contract.rfp.awardedBid?.companyId].includes(company.id);
  }
  // Not sent yet: only the company that uploaded it.
  return file.companyId === company.id;
}

/** An RFP is seen by its company, by everyone when open to all, by invited companies, and by any company that bid. */
export async function canSeeRfp(rfp: { id: string; companyId: string; openToAll: boolean; status: string; invites: { registrationNo: string }[] }, company: Company) {
  if (rfp.companyId === company.id) return true;
  if (rfp.status === 'cancelled') return false;
  if (rfp.openToAll || rfp.invites.some(i => i.registrationNo === company.registrationNo)) return true;
  return (await prisma.rfpBid.count({ where: { rfpId: rfp.id, companyId: company.id } })) > 0;
}
