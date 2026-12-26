import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

// Every page lives under its language: /ar/... and /en/... (PLAN.md W-D5). Every address in PLAN.md §4
// is here; lib/urls.ts builds them.

export default [
  index('routes/start.tsx'),

  // W3.6: sitemap.xml and robots.txt, outside the language.
  route('sitemap.xml', 'routes/sitemap.ts'), // W3.6
  route('robots.txt', 'routes/robots.ts'), // W3.6

  // The kit page (W2.8): on the development server only; a built site answers 404 there.
  ...(process.env.NODE_ENV === 'production' ? [] : [route('dev/kit/:lang?', 'routes/dev-kit.tsx')]),
  route(':lang', 'routes/lang.tsx', [
    index('routes/home.tsx'),

    // Public: rendered on the server (W3). A blank line between tasks, so tasks built side by side
    // never change neighbouring lines.
    route('refurbished', 'routes/refurbished.tsx'), // W3.2

    route('search', 'routes/search.tsx'), // W3.3
    route('c/:category', 'routes/category.tsx'), // W3.3

    route('auctions', 'routes/auctions.tsx'), // W3.5

    route('listing/:id', 'routes/listing.tsx'), // W3.4

    route('legal/:doc', 'routes/legal.tsx'), // W3.7

    // Signing in: a frame the browser fills in, open to guests (W4.1).
    route('account/sign-in', 'routes/sign-in.tsx'), // W4.1
    route('account/email', 'routes/email.tsx'), // W4.1
    route('account/reset-password', 'routes/reset-password.tsx'), // W4.1

    // Signed in only (routes/account-only.tsx sends a guest to sign-in first).
    // A blank line between tasks here too.
    layout('routes/account-only.tsx', [
      route('account', 'routes/account.tsx'), // W4.4

      route('account/id', 'routes/id-verification.tsx'), // W7.3

      route('saved', 'routes/saved.tsx'), // W5.1

      route('listing/:id/offer', 'routes/make-offer.tsx'), // W5.2
      route('chats', 'routes/chats.tsx', { id: 'chats' }), // W5.2
      route('chats/:chatId', 'routes/chats.tsx', { id: 'chat' }), // W5.2

      route('checkout/:listingId', 'routes/checkout.tsx'), // W5.4
      route('orders', 'routes/orders.tsx'), // W5.5
      route('orders/:orderId', 'routes/order.tsx'), // W5.5
      route('orders/:orderId/cancel', 'routes/cancel-order.tsx'), // W5.5
      route('orders/:orderId/problem', 'routes/order-problem.tsx'), // W5.5

      route('sell', 'routes/sell.tsx'), // W6.1

      route('listing/:id/edit', 'routes/edit-listing.tsx'), // W6.3
      route('sales', 'routes/sales.tsx'), // W6.3
      route('sales/payout', 'routes/payout.tsx'), // W6.3
      route('notifications', 'routes/notifications.tsx'), // W7.1
      route('support', 'routes/support.tsx'), // W7.2
      route('report', 'routes/report.tsx'), // W7.6
    ]),

    // Business RFPs (W10): on a computer only (a phone goes Home), signed in only, and every page but
    // verify for a verified company (routes/business.tsx).
    layout('routes/computer-only.tsx', [
      layout('routes/account-only.tsx', { id: 'business-account-only' }, [
        layout('routes/business.tsx', [
          route('business', 'routes/business-board.tsx'),
          route('business/verify', 'routes/business-verify.tsx'),
          route('business/new', 'routes/business-new.tsx'),
          route('business/rfps/:rfpId', 'routes/business-rfp.tsx'),
          route('business/rfps/:rfpId/bids', 'routes/business-bids.tsx'),
          route('business/rfps/:rfpId/contract', 'routes/business-contract.tsx'),
        ]),
      ]),
    ]),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
