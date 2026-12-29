// Orders from the Madmoon Deals API (docs/API.md → Checkout, Orders & Escrow).

import { api } from '../api/client';
import { toOrder, type OrderDto } from './dto';
import type { OrdersService } from './types';

const orderPath = (orderId: string) => `/orders/${encodeURIComponent(orderId)}`;

export const httpOrdersService: OrdersService = {
  createOrder: async input =>
    toOrder(await api.post<OrderDto>('/orders', input)),
  payOrder: async (orderId, cardToken) =>
    toOrder(
      await api.post<OrderDto>(`${orderPath(orderId)}/pay`, { cardToken }),
    ),
  getOrder: async orderId =>
    toOrder(await api.get<OrderDto>(orderPath(orderId))),
  getMyOrders: async () =>
    (await api.get<OrderDto[]>('/me/orders')).map(toOrder),
  getMySales: async () => (await api.get<OrderDto[]>('/me/sales')).map(toOrder),
  cancelOrder: async (orderId, reason, note) =>
    toOrder(
      await api.post<OrderDto>(`${orderPath(orderId)}/cancel`, {
        reason,
        note,
      }),
    ),
  reportItemIssue: async (orderId, reason, note) =>
    toOrder(
      await api.post<OrderDto>(`${orderPath(orderId)}/problem`, {
        reason,
        note,
      }),
    ),
};
