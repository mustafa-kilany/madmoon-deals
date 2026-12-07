// Auctions: /ar/auctions?<choices> (PLAN.md W3.5, DESIGN.md §6.5). Public and rendered on the server for
// the address's choices (lib/browseParams.ts, auctions only, ending soonest first unless chosen), so a
// filtered page can be shared and Google can read it; indexed. The "won, waiting for payment" list is the
// signed-in person's, asked for in the browser (features/auctions/WonAuctions.tsx).
import { loadPublic } from '~/api/loadPublic';
import { AuctionsPage } from '~/features/auctions/AuctionsPage';
import { getCategories, getCategoryFilters, searchListings } from '~/features/catalog/api';
import { i18nFor, isLang } from '~/i18n';
import { browseQuery, parseBrowse } from '~/lib/browseParams';
import { seo, withSite } from '~/lib/seo';
import { urls } from '~/lib/urls';
import type { Route } from './+types/auctions';

export const loader = ({ request }: Route.LoaderArgs) =>
  withSite(
    loadPublic(async () => {
      const state = parseBrowse(new URL(request.url).searchParams, { auctionOnly: true });
      const [categories, categoryFilters, listings] = await Promise.all([
        getCategories(),
        getCategoryFilters(),
        searchListings(browseQuery(state, { auctionOnly: true })),
      ]);
      return { categories, categoryFilters, listings };
    }),
  );

// The head (W3.6): the auctions' address without the choices is the one Google keeps.
export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  const { t } = i18nFor(lang);
  if (!loaderData) return [{ title: t('common.appName') }];
  return seo({ lang, site: loaderData.site, at: urls.auctions, title: t('screens.auctions'), description: t('auctions.tagline') });
};

// Bids and end times change: no shared cache may keep the page (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Auctions({ loaderData }: Route.ComponentProps) {
  return <AuctionsPage {...loaderData} />;
}
