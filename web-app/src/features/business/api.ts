// Business RFPs (PLAN.md W10): the API's calls and shapes (docs/API.md → Business RFPs). Website only: the
// phone app has no business side, so these live here, not in the app's services.
import type { Lang } from '~/i18n';
import type { BusinessView } from '~/lib/urls';
import { api } from '~/api/client';

export type FileKind = 'pdf' | 'word' | 'excel' | 'powerpoint';
export type BusinessFile = { id: string; name: string; sizeBytes: number; kind: FileKind; version?: number };

export type BusinessCompany = {
  id: string;
  registrationNo: string;
  legalName: string;
  activity: string;
  registeredYear: number | null;
  signatoryName: string;
  signatoryTitle: string;
  city: string;
  verifiedAt: string;
};
export type BusinessMe = { company: BusinessCompany | null; sanadAvailable: boolean };

export const RFP_CATEGORIES = ['it', 'construction', 'office', 'logistics', 'marketing', 'other'] as const;
export type RfpCategory = (typeof RFP_CATEGORIES)[number];
/** open: taking bids; closed: past the deadline, not awarded yet. */
export type RfpPhase = 'open' | 'closed' | 'awarded' | 'cancelled';

export type RfpSummary = {
  id: string;
  code: string;
  title: string;
  category: RfpCategory;
  summary: string;
  company: { name: string; city: string };
  budgetMinFils: number | null;
  budgetMaxFils: number | null;
  deliveryPlace: string;
  closesAt: string;
  openToAll: boolean;
  phase: RfpPhase;
  bidCount: number;
  mine: boolean;
  bidding: boolean;
  createdAt: string;
};

export type RfpBid = { id: string; priceFils: number; deliveryDays: number; validUntil: string; note: string; files: BusinessFile[]; submittedAt: string };

export type RfpQuestion = { id: string; question: string; answer: string | null; askedAt: string; answeredAt: string | null; mine: boolean };

export type Rfp = RfpSummary & {
  details: string;
  invites?: string[];
  files: BusinessFile[];
  questions: RfpQuestion[];
  myBid: RfpBid | null;
  award: null | {
    youWon: boolean;
    decidedAt: string;
    companyName?: string;
    priceFils?: number;
    deliveryDays?: number;
    reason?: string | null;
    decidedBy?: string | null;
  };
};

export type RfpBidForRequester = RfpBid & {
  company: { name: string; registrationNo: string; city: string; verifiedAt: string; contractsDone: number };
  shortlisted: boolean;
  awarded: boolean;
};

export type ContractSide = { name: string; signatory: string; signedAt: string | null; signedBy: string | null };
export type RfpContract = {
  rfpId: string;
  code: string;
  title: string;
  you: 'requester' | 'vendor';
  version: number;
  complete: boolean;
  sentAt: string;
  award: { priceFils: number; deliveryDays: number; reason: string | null; decidedBy: string | null; decidedAt: string | null };
  requester: ContractSide;
  vendor: ContractSide;
  changes: { by: 'requester' | 'vendor'; note: string; at: string } | null;
  files: BusinessFile[];
};

export type NewRfp = {
  title: string;
  category: RfpCategory;
  summary: string;
  details: string;
  budgetMinFils?: number;
  budgetMaxFils?: number;
  deliveryPlace: string;
  closesAt: string;
  openToAll: boolean;
  invites: string[];
  fileIds: string[];
};
export type NewBid = { priceFils: number; deliveryDays: number; validUntil: string; note: string; fileIds: string[] };

export const getBusinessMe = () => api.get<BusinessMe>('/business/me');
export const startVerify = (lang: Lang) => api.post<{ redirectUrl: string }>('/business/verify', { consent: true, lang });
export const withdrawCompany = () => api.delete<void>('/business/me');

export const uploadBusinessFile = (file: File, onProgress?: (sent: number) => void, signal?: AbortSignal) => {
  const form = new FormData();
  form.append('file', file);
  return api.upload<BusinessFile>('/business/files', form, onProgress, signal);
};

export const getRfps = (view: BusinessView) => api.get<{ rfps: RfpSummary[] }>(`/business/rfps?view=${view}`);
export const postRfp = (body: NewRfp) => api.post<Rfp>('/business/rfps', body);
export const getRfp = (id: string) => api.get<Rfp>(`/business/rfps/${encodeURIComponent(id)}`);
export const askQuestion = (id: string, question: string) => api.post<Rfp>(`/business/rfps/${encodeURIComponent(id)}/questions`, { question });
export const answerQuestion = (id: string, questionId: string, answer: string) =>
  api.post<Rfp>(`/business/rfps/${encodeURIComponent(id)}/questions/${encodeURIComponent(questionId)}/answer`, { answer });
export const sendBid = (id: string, body: NewBid) => api.put<Rfp>(`/business/rfps/${encodeURIComponent(id)}/bid`, body);
export const withdrawBid = (id: string) => api.delete<Rfp>(`/business/rfps/${encodeURIComponent(id)}/bid`);
export const getBids = (id: string) => api.get<{ bids: RfpBidForRequester[] }>(`/business/rfps/${encodeURIComponent(id)}/bids`);
export const setShortlisted = (id: string, bidId: string, shortlisted: boolean) =>
  api.post<void>(`/business/rfps/${encodeURIComponent(id)}/bids/${encodeURIComponent(bidId)}/shortlist`, { shortlisted });
export const awardBid = (id: string, body: { bidId: string; reason: string; contractFileId: string }) =>
  api.post<RfpContract>(`/business/rfps/${encodeURIComponent(id)}/award`, body);
export const getContract = (id: string) => api.get<RfpContract>(`/business/rfps/${encodeURIComponent(id)}/contract`);
export const sendContractVersion = (id: string, fileId: string) => api.post<RfpContract>(`/business/rfps/${encodeURIComponent(id)}/contract/version`, { fileId });
export const askContractChanges = (id: string, note: string) => api.post<RfpContract>(`/business/rfps/${encodeURIComponent(id)}/contract/changes`, { note });
export const startSigning = (id: string, lang: Lang) =>
  api.post<{ redirectUrl: string }>(`/business/rfps/${encodeURIComponent(id)}/contract/sign`, { consent: true, lang });
