// Orders as they travel (docs/API.md → Checkout, Orders & Escrow) and their converter to the app's
// `Order`. No client and no React Native here: the customer website uses the same converter
// (web-app/PLAN.md W-D17).

import type { DeliveryFailure, Order, OrderProblem } from '@/lib/types';
import { fromIso, fromIsoMaybe, type Dated } from '../api/wire';

export type ProblemDto<T extends { at: number }> = Omit<T, 'at'> & {
  at: string;
};
export type OrderDto = Omit<
  Dated<Order, 'createdAt' | 'deliveredAt' | 'refundedAt'>,
  'cancel' | 'itemIssue' | 'deliveryFailed'
> & {
  cancel?: ProblemDto<OrderProblem>;
  itemIssue?: ProblemDto<OrderProblem>;
  deliveryFailed?: ProblemDto<DeliveryFailure>;
};

export const toProblem = <T extends { at: number }>(
  p: ProblemDto<T> | undefined,
): T | undefined =>
  p ? ({ ...p, at: fromIso(p.at) } as unknown as T) : undefined;

export const toOrder = (o: OrderDto): Order => ({
  ...o,
  createdAt: fromIso(o.createdAt),
  deliveredAt: fromIsoMaybe(o.deliveredAt),
  refundedAt: fromIsoMaybe(o.refundedAt),
  cancel: toProblem<OrderProblem>(o.cancel),
  itemIssue: toProblem<OrderProblem>(o.itemIssue),
  deliveryFailed: toProblem<DeliveryFailure>(o.deliveryFailed),
});
