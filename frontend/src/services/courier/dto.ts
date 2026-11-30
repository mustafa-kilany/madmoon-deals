// A courier's deliveries as they travel (docs/API.md → Couriers) and their converter to the app's
// `Delivery`. No client and no React Native here, like the other areas' dto.ts (web-app/PLAN.md
// W-D17), though couriers stay on the phone (W-D6).

import type { Delivery, DeliveryFailure, OrderProblem } from '@/lib/types';
import { fromIso, fromIsoMaybe, type Dated } from '../api/wire';
import { toProblem, type ProblemDto } from '../orders/dto';

export type DeliveryDto = Omit<
  Dated<Delivery, 'assignedAt' | 'pickedUpAt' | 'deliveredAt'>,
  'buyerIssue' | 'failed'
> & {
  buyerIssue?: ProblemDto<OrderProblem>;
  failed?: ProblemDto<DeliveryFailure>;
};

export const toDelivery = (d: DeliveryDto): Delivery => ({
  ...d,
  assignedAt: fromIso(d.assignedAt),
  pickedUpAt: fromIsoMaybe(d.pickedUpAt),
  deliveredAt: fromIsoMaybe(d.deliveredAt),
  buyerIssue: toProblem<OrderProblem>(d.buyerIssue),
  failed: toProblem<DeliveryFailure>(d.failed),
});
