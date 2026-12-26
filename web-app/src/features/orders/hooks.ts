// Orders from the buyer's side (PLAN.md W5.4, W5.5), as the app's frontend/src/services/orders/http.ts and
// features/checkout/hooks/useOrders.ts. Signed in, in the browser only. Paying sends the page's language,
// so the bank's card check comes back to this website in it (W1.5): /<lang>/orders/<id>?payment=….
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { config } from '@app/config';
import type { CancelReason, ItemIssueReason } from '@app/lib/deliveryProblems';
import type { Order } from '@app/lib/types';
import type { CreateOrderInput } from '@app/services/orders/types';
import { toOrder, type OrderDto } from '@app/services/orders/dto';
import { api } from '~/api/client';
import { queryKeys } from '~/api/queryClient';
import type { Lang } from '~/i18n';

const part = encodeURIComponent;
export const orderKey = (orderId: string) => [...queryKeys.orders, orderId] as const;

export const createOrder = async (input: CreateOrderInput): Promise<Order> => toOrder(await api.post<OrderDto>('/orders', input));
export const payOrder = async ({ orderId, cardToken, lang }: { orderId: string; cardToken: string; lang: Lang }): Promise<Order> =>
  toOrder(await api.post<OrderDto>(`/orders/${part(orderId)}/pay`, { cardToken, lang }));
export const getOrder = async (orderId: string): Promise<Order> => toOrder(await api.get<OrderDto>(`/orders/${part(orderId)}`));
export const getMyOrders = async (): Promise<Order[]> => (await api.get<OrderDto[]>('/me/orders')).map(toOrder);

/** The street at a position, in the page's language ('' when unknown). */
export const reverseGeocode = async ({ lat, lng }: { lat: number; lng: number }, lang: Lang): Promise<string> =>
  (await api.get<{ address: string }>(`/geocode/reverse?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}&lang=${lang}`)).address;

export const useCreateOrder = () => useMutation({ mutationFn: createOrder });

export function usePayOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: payOrder,
    onSuccess: order => {
      client.setQueryData(orderKey(order.id), order);
      void client.invalidateQueries({ queryKey: queryKeys.orders });
      void client.invalidateQueries({ queryKey: queryKeys.items }); // the listing is now reserved
    },
  });
}

/** The orders and one order, refreshed every 15 s as the app does, so courier steps show by themselves. */
export const useMyOrders = (enabled = true) =>
  useQuery({ queryKey: queryKeys.orders, queryFn: getMyOrders, refetchInterval: config.pollMs.orders, enabled });
export const useOrder = (orderId: string) =>
  useQuery({ queryKey: orderKey(orderId), queryFn: () => getOrder(orderId), refetchInterval: config.pollMs.orders, enabled: !!orderId });

type ProblemInput<R> = { orderId: string; reason: R; note?: string };

const cancelOrder = async ({ orderId, reason, note }: ProblemInput<CancelReason>) =>
  toOrder(await api.post<OrderDto>(`/orders/${part(orderId)}/cancel`, { reason, note }));
const reportItemIssue = async ({ orderId, reason, note }: ProblemInput<ItemIssueReason>) =>
  toOrder(await api.post<OrderDto>(`/orders/${part(orderId)}/problem`, { reason, note }));

function useOrderChange<R>(send: (input: ProblemInput<R>) => Promise<Order>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: order => {
      client.setQueryData(orderKey(order.id), order);
      void client.invalidateQueries({ queryKey: queryKeys.orders });
      void client.invalidateQueries({ queryKey: queryKeys.items });
    },
  });
}

/** Before pickup: the money comes back and the listing goes on sale again. */
export const useCancelOrder = () => useOrderChange(cancelOrder);
/** At the door, instead of the PIN. */
export const useReportItemIssue = () => useOrderChange(reportItemIssue);
