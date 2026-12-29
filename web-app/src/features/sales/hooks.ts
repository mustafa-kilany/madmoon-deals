// My sales and the payout bank account (PLAN.md W6.3), as the app's frontend/src/features/checkout/hooks/
// useOrders.ts (useMySales) and features/auth/hooks/useAccount.ts (the payout account). Signed in, in the
// browser only. Both keys sit under 'me', so sign-out clears them (api/queryClient.ts).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { config } from '@app/config';
import { normalizeIban } from '@app/lib/iban';
import type { Order } from '@app/lib/types';
import type { PayoutAccount, PayoutAccountInput } from '@app/services/auth/types';
import { toOrder, type OrderDto } from '@app/services/orders/dto';
import { api } from '~/api/client';
import { queryKeys } from '~/api/queryClient';

export const salesKey = [...queryKeys.orders, 'sales'] as const;
export const payoutKey = [...queryKeys.me, 'payout-account'] as const;

export const getMySales = async (): Promise<Order[]> => (await api.get<OrderDto[]>('/me/sales')).map(toOrder);

/** Newest first; refreshed while open, as the app does, so courier steps show without a reload. */
export const useMySales = () => useQuery({ queryKey: salesKey, queryFn: getMySales, refetchInterval: config.pollMs.orders });

export const usePayoutAccount = () =>
  useQuery({ queryKey: payoutKey, queryFn: () => api.get<PayoutAccount>('/me/payout-account') });

export function useSavePayoutAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PayoutAccountInput) => api.put<PayoutAccount>('/me/payout-account', input),
    onSuccess: account => client.setQueryData(payoutKey, account),
  });
}

/** Accounts without a password (Google, Apple): a code by email confirms a change. */
export const useSendPayoutCode = () => useMutation({ mutationFn: () => api.post<void>('/me/payout-account/code') });

/** An IBAN as it's typed, in groups of four ("JO94 CBJO 0010 …"), at most 30 characters. */
export function ibanGroups(text: string): string {
  const plain = normalizeIban(text).replace(/[^0-9A-Z]/g, '').slice(0, 30);
  return plain.replace(/(.{4})(?=.)/g, '$1 ');
}
