// The headers every page is sent with (PLAN.md W0.6; SECURITY_PLAN S12 when the cookie arrives).
// The session cookie can't be read by script (W1.2), but injected script could still act as the
// visitor, so the Content-Security-Policy only runs our own files plus the page's own inline
// start-up scripts, which carry a fresh nonce on every page.

type Options = {
  /** A fresh random value for this page: the inline scripts carry it. */
  nonce: string;
  /** Where the browser reaches the API (VITE_API_URL). */
  apiUrl: string;
  /** The built site. The development server injects its own reload scripts, so it gets no policy. */
  production: boolean;
};

export function securityHeaders({ nonce, apiUrl, production }: Options): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Checkout's "use my location" needs the location, on our own pages only (W5.4).
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (!production) return headers;

  const api = new URL(apiUrl);
  const live = `${api.protocol === 'https:' ? 'wss:' : 'ws:'}//${api.host}`; // the live bids and chat socket
  headers['Content-Security-Policy'] = [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self'",
    "font-src 'self'",
    // Listing photos come from the API or the photo storage's address (cdn.madmoondeals.com). The API's
    // own address is named too, for a local API on http (the test API's category and report photos).
    `img-src 'self' ${api.origin} https: data: blob:`,
    `connect-src 'self' ${api.origin} ${live}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(api.protocol === 'https:' ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
  if (api.protocol === 'https:') headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return headers;
}
