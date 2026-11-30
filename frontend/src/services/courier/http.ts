// The courier's deliveries from the Madmoon Deals API (docs/API.md → Couriers).

import { api } from '../api/client';
import { toOrder, type OrderDto } from '../orders/dto';
import { toDelivery, type DeliveryDto } from './dto';
import type { CourierService } from './types';

export const httpCourierService: CourierService = {
  getDeliveries: async () =>
    (await api.get<DeliveryDto[]>('/courier/deliveries')).map(toDelivery),
  markPickedUp: async orderId =>
    toDelivery(
      await api.post<DeliveryDto>(
        `/courier/deliveries/${encodeURIComponent(orderId)}/picked-up`,
      ),
    ),
  confirmDelivery: async (orderId, pin) =>
    toOrder(
      await api.post<OrderDto>('/courier/confirm-delivery', { orderId, pin }),
    ),
  markFailed: async (orderId, reason, note) =>
    toDelivery(
      await api.post<DeliveryDto>(
        `/courier/deliveries/${encodeURIComponent(orderId)}/failed`,
        { reason, note },
      ),
    ),
};
