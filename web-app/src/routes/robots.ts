// /robots.txt (PLAN.md W3.6, PATTERNS.md §10): everything open but the signed-in pages and search, and
// where the sitemap is, on the site's own address.
import { siteUrl } from '~/lib/seo';
import { robotsTxt } from '~/lib/sitemap';

export const loader = () =>
  new Response(robotsTxt(siteUrl()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
