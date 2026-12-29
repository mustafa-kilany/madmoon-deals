// Business RFPs (PLAN.md W10): TanStack Query hooks. Every key starts with 'business', which is private
// (api/queryClient.ts removes it at sign-out). Changes wait for the server (PATTERNS.md §4.4): a bid, an
// award and a signature are commitments.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiBaseUrl } from '~/api/client';
import type { BusinessView } from '~/lib/urls';
import type { Lang } from '~/i18n';
import {
  answerQuestion,
  askContractChanges,
  askQuestion,
  awardBid,
  getBids,
  getBusinessMe,
  getContract,
  getRfp,
  getRfps,
  postRfp,
  sendBid,
  sendContractVersion,
  setShortlisted,
  startSigning,
  startVerify,
  withdrawBid,
  withdrawCompany,
  type NewBid,
  type Rfp,
  type RfpContract,
} from './api';

export const businessKeys = {
  all: ['business'] as const,
  me: ['business', 'me'] as const,
  rfps: (view: BusinessView) => ['business', 'rfps', view] as const,
  rfp: (id: string) => ['business', 'rfp', id] as const,
  bids: (id: string) => ['business', 'bids', id] as const,
  contract: (id: string) => ['business', 'contract', id] as const,
};

/** Where a document downloads from: the API, with the session cookie (it checks who may read it). */
export const fileUrl = (id: string) => `${apiBaseUrl()}/business/files/${encodeURIComponent(id)}`;

export const useBusinessMe = () => useQuery({ queryKey: businessKeys.me, queryFn: getBusinessMe });
export const useRfps = (view: BusinessView) => useQuery({ queryKey: businessKeys.rfps(view), queryFn: () => getRfps(view) });
export const useRfp = (id: string) => useQuery({ queryKey: businessKeys.rfp(id), queryFn: () => getRfp(id) });
export const useBids = (id: string, enabled = true) => useQuery({ queryKey: businessKeys.bids(id), queryFn: () => getBids(id), enabled, retry: false });
export const useContract = (id: string) => useQuery({ queryKey: businessKeys.contract(id), queryFn: () => getContract(id), retry: false });

export const useStartVerify = () => useMutation({ mutationFn: (lang: Lang) => startVerify(lang) });
export const useStartSigning = (id: string) => useMutation({ mutationFn: (lang: Lang) => startSigning(id, lang) });

export function useWithdrawCompany() {
  const client = useQueryClient();
  return useMutation({ mutationFn: withdrawCompany, onSuccess: () => client.removeQueries({ queryKey: businessKeys.all }) });
}

/** A change that answers with the RFP: it goes straight into the cache, and the lists refresh. */
function useRfpChange<V>(id: string, change: (vars: V) => Promise<Rfp>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: rfp => {
      client.setQueryData(businessKeys.rfp(id), rfp);
      void client.invalidateQueries({ queryKey: ['business', 'rfps'] });
    },
  });
}

export function usePostRfp() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: postRfp,
    onSuccess: rfp => {
      client.setQueryData(businessKeys.rfp(rfp.id), rfp);
      void client.invalidateQueries({ queryKey: ['business', 'rfps'] });
    },
  });
}

export const useAskQuestion = (id: string) => useRfpChange(id, (question: string) => askQuestion(id, question));
export const useAnswerQuestion = (id: string) => useRfpChange(id, ({ questionId, answer }: { questionId: string; answer: string }) => answerQuestion(id, questionId, answer));
export const useSendBid = (id: string) => useRfpChange(id, (body: NewBid) => sendBid(id, body));
export const useWithdrawBid = (id: string) => useRfpChange(id, () => withdrawBid(id));

export function useShortlist(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ bidId, shortlisted }: { bidId: string; shortlisted: boolean }) => setShortlisted(id, bidId, shortlisted),
    onSuccess: () => client.invalidateQueries({ queryKey: businessKeys.bids(id) }),
  });
}

/** A change that answers with the contract (the award, a new version, a change request). */
function useContractChange<V>(id: string, change: (vars: V) => Promise<RfpContract>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: contract => {
      client.setQueryData(businessKeys.contract(id), contract);
      void client.invalidateQueries({ queryKey: businessKeys.rfp(id) });
      void client.invalidateQueries({ queryKey: businessKeys.bids(id) });
      void client.invalidateQueries({ queryKey: ['business', 'rfps'] });
    },
  });
}

export const useAward = (id: string) => useContractChange(id, (body: { bidId: string; reason: string; contractFileId: string }) => awardBid(id, body));
export const useContractVersion = (id: string) => useContractChange(id, (fileId: string) => sendContractVersion(id, fileId));
export const useContractChanges = (id: string) => useContractChange(id, (note: string) => askContractChanges(id, note));
