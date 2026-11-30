import { Router } from 'express';
import { z } from 'zod';
import { ApiError } from '../../lib/errors';
import { publicUrl } from '../../lib/publicUrl';
import { webReturnFor } from '../../lib/webReturn';
import { currentUser, requireCustomer } from '../auth/requireUser';
import { deliveryDetails } from './delivery';
import { createOrder, getOrder, listMyOrders, listMySales } from './orders';
import { payOrder } from './pay';
import { cancelInput, cancelOrder, itemIssueInput, reportItemIssue } from './problems';
import { toApiOrder, toApiSale } from './shapes';
import { LIMITS } from '../../lib/rateLimit';
import { cardTokenField } from '../payments/cardToken';

// docs/API.md → Phase 6: Checkout, Orders & Escrow (BACKEND_PLAN B7).

export const orderRoutes = Router();

const newOrder = z.object({
  listingId: z.string().min(1),
  offerId: z.string().min(1).optional(),
  delivery: deliveryDetails,
});

orderRoutes.post('/orders', ...requireCustomer, ...LIMITS.order, async (req, res) => {
  const order = await createOrder(currentUser(res.locals).id, newOrder.parse(req.body));
  res.status(201).json(toApiOrder(order, req));
});

// cardToken: the payment provider's token from the app's card field, or "saved"
// for the account's saved card (POST /me/payment-card).
orderRoutes.post('/orders/:id/pay', ...requireCustomer, ...LIMITS.pay, async (req, res) => {
  const { cardToken } = z.object({ cardToken: cardTokenField }).parse(req.body);
  const me = currentUser(res.locals);
  const token = cardToken === 'saved' ? me.cardToken : cardToken;
  if (!token) throw new ApiError(422, 'VALIDATION', 'cardToken: no saved card on this account');
  // W1.5: from the website, the bank sends the buyer back through a callback that ends on the website.
  const site = webReturnFor(req);
  const returnUrl = publicUrl(req, site ? `/v1/payments/callback/${site}` : '/v1/payments/callback');
  const order = await payOrder(me.id, req.params.id as string, token, returnUrl);
  res.json(toApiOrder(order, req));
});

orderRoutes.get('/me/orders', ...requireCustomer, async (req, res) => {
  res.json((await listMyOrders(currentUser(res.locals).id)).map(order => toApiOrder(order, req)));
});

orderRoutes.get('/me/sales', ...requireCustomer, async (req, res) => {
  res.json((await listMySales(currentUser(res.locals).id)).map(order => toApiSale(order, req)));
});

// The buyer sees the PIN; the seller sees the sale (no PIN, no phone or address).
orderRoutes.get('/orders/:id', ...requireCustomer, async (req, res) => {
  const { order, role } = await getOrder(currentUser(res.locals).id, req.params.id as string);
  res.json(role === 'buyer' ? toApiOrder(order, req) : toApiSale(order, req));
});

// B15.3: the buyer cancels until the driver has picked it up (money back at once).
orderRoutes.post('/orders/:id/cancel', ...requireCustomer, async (req, res) => {
  const input = cancelInput.parse(req.body);
  res.json(toApiOrder(await cancelOrder(currentUser(res.locals).id, req.params.id as string, input), req));
});

// B15.4: at the door, a problem with the item instead of the PIN.
orderRoutes.post('/orders/:id/problem', ...requireCustomer, async (req, res) => {
  const input = itemIssueInput.parse(req.body);
  res.json(toApiOrder(await reportItemIssue(currentUser(res.locals).id, req.params.id as string, input), req));
});
