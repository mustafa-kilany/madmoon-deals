import express from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { prisma } from './db';
import { requireAppBuild } from './lib/appBuild';
import { errorHandler, notFound, refuseNulBytes } from './lib/errors';
import { requestLogger } from './lib/logger';
import { adminAdminsRoutes } from './modules/admin/admins';
import { adminAnalyticsRoutes } from './modules/admin/analytics';
import { adminAuthRoutes } from './modules/admin/auth';
import { auditRoutes } from './modules/admin/audit';
import { adminOrdersRoutes } from './modules/admin/orders';
import { adminQueueRoutes } from './modules/admin/queues';
import { statsRoutes } from './modules/admin/stats';
import { adminStoreRoutes } from './modules/admin/stores';
import { adminUsersRoutes } from './modules/admin/users';
import { authRoutes } from './modules/auth/routes';
import { businessRoutes } from './modules/business/routes';
import { certificateRoutes } from './modules/certificates/routes';
import { courierRoutes } from './modules/courier/routes';
import { geocodeRoutes } from './modules/geocode/routes';
import { identityRoutes } from './modules/identity/routes';
import { legalRoutes } from './modules/legal/routes';
import { listingRoutes } from './modules/catalog/listings.routes';
import { referenceRoutes } from './modules/catalog/reference.routes';
import { refurbishedRoutes } from './modules/refurbished/routes';
import { negotiationRoutes } from './modules/negotiation/routes';
import { notificationRoutes } from './modules/notifications/routes';
import { adminOrderRoutes } from './modules/orders/admin';
import { orderRoutes } from './modules/orders/routes';
import { cardRoutes } from './modules/payments/card';
import { paymentRoutes } from './modules/payments/routes';
import { payoutAccountRoutes } from './modules/payouts/account';
import { safetyRoutes } from './modules/safety/routes';
import { sellingRoutes } from './modules/selling/routes';
import { staffRoutes } from './modules/staff/routes';
import { supportRoutes } from './modules/support/routes';
import { uploadRoutes } from './modules/uploads/routes';
import { uploadDir } from './lib/storage';
import { refuseForgedRequests } from './modules/auth/webSession';
import { env } from './env';
import { categoryImageDir, demoCertificateDir } from './reference';

export const app = express();
app.disable('x-powered-by');
// Behind a proxy / load balancer: req.ip (rate limits, sessions) is then the user's address.
if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);
// Security headers. The API serves JSON plus a few small pages (bank / Sanad
// callbacks) and photos the app loads from another origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(requestLogger);

// S0.8: only the dashboard's own website may call the admin API from a browser. The
// phone app needs no CORS; any other origin gets no Access-Control headers at all.
app.use('/v1/admin', (req, res, next) => {
  const origin = req.get('origin');
  if (!origin || origin !== env.ADMIN_ORIGIN) return next();
  res.set({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  });
  if (req.method === 'OPTIONS') return void res.status(204).end();
  next();
});

// W1.1 (web-app/PLAN.md): the customer website may call the customer API from a browser, with the
// session cookie (credentials). Only that one origin, never the admin API, never '*'.
app.use('/v1', (req, res, next) => {
  if (!env.WEB_ORIGIN || req.path === '/admin' || req.path.startsWith('/admin/')) return next();
  res.vary('Origin'); // a cache must never hand the website's answer to another origin, or the reverse
  if (req.get('origin') !== env.WEB_ORIGIN) return next();
  res.set({
    'Access-Control-Allow-Origin': env.WEB_ORIGIN,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, X-Device-Id, X-Requested-With',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
    'Access-Control-Max-Age': '600',
  });
  if (req.method === 'OPTIONS') return void res.status(204).end();
  next();
});
// W1.3: changes signed in by the website's cookie only from the website itself.
app.use('/v1', refuseForgedRequests);

// Files this server hosts (moves to a CDN with photo storage, BACKEND_PLAN B3).
app.use('/static/categories', express.static(categoryImageDir, { maxAge: '7d' }));
// Uploaded photos, when they are on this server's disk (development). Names are random. Production: the public bucket.
if (env.STORAGE === 'local') app.use('/files', express.static(uploadDir, { maxAge: '30d', immutable: true }));
if (env.NODE_ENV !== 'production')
  app.use('/static/certificates', express.static(demoCertificateDir, { maxAge: '7d' }));

// Imports send up to 1000 rows; every other endpoint gets small JSON bodies.
app.use('/v1/admin/refurbished', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '64kb' }));
app.use(refuseNulBytes);
// F3: a fence for floods, far above any person (a shared mobile-carrier address carries many people).
// Counted in each server's memory, unlike the budgets (lib/rateLimit.ts SharedStore): a database write
// on every request would cost more than letting two servers each allow 3 000 a minute.
// W1.8: the website's server renders every visitor's pages from ONE address: public reads (listings,
// categories, cities) get no lower per-address limit. catalog/publicReads.e2e.ts fails if they do.
app.use(
  '/v1',
  rateLimit({
    windowMs: 60_000,
    limit: 3000 * env.RATE_LIMIT_MULTIPLIER,
    standardHeaders: false,
    legacyHeaders: false,
    skip: req => req.path === '/health',
    keyGenerator: req => ipKeyGenerator(req.ip ?? ''),
    handler: (_req, res) => void res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests: wait a minute' } }),
  }),
);

// M3: an app too old for this API is told to update, before anything else answers it. Callers
// that don't send X-App-Build (the dashboard, the bank's and Sanad's pages) aren't apps.
app.use('/v1', requireAppBuild);

const v1 = express.Router();

// Is the server up, and can it reach the database?
v1.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, database: 'connected' });
});

v1.use(authRoutes);
v1.use(adminAuthRoutes);
v1.use(adminAdminsRoutes);
v1.use(auditRoutes);
v1.use(statsRoutes);
v1.use(adminAnalyticsRoutes);
v1.use(adminOrdersRoutes);
v1.use(adminUsersRoutes);
v1.use(adminQueueRoutes);
v1.use(adminStoreRoutes);
v1.use(legalRoutes);
v1.use(referenceRoutes);
v1.use(listingRoutes);
v1.use(sellingRoutes);
v1.use(certificateRoutes);
v1.use(safetyRoutes);
v1.use(negotiationRoutes);
v1.use(orderRoutes);
v1.use(adminOrderRoutes);
v1.use(paymentRoutes);
v1.use(cardRoutes);
v1.use(payoutAccountRoutes);
v1.use(courierRoutes);
v1.use(geocodeRoutes);
v1.use(staffRoutes);
v1.use(notificationRoutes);
v1.use(supportRoutes);
v1.use(refurbishedRoutes);
v1.use(uploadRoutes);
v1.use(identityRoutes);
v1.use(businessRoutes);

app.use('/v1', v1);
app.use(notFound);
app.use(errorHandler);
