// /ar/listing/<id> (PLAN.md W3.4, W-D19): one listing, rendered on the website's server so Google and
// WhatsApp see it. An unknown or withdrawn id is a real 404 (loadPublic: the API's NOT_FOUND), drawn by
// the error page. An auction at the same address is its own page (W3.5, features/auctions/AuctionPage):
// the loader reads its bids too, so the whole page arrives from the server; noindex for now.
// Reserved and sold listings stay out of Google too (PATTERNS.md §10); W3.6 adds the rest of the head (description, Open Graph, Product data).
import { loadPublic } from '~/api/loadPublic';
import { AuctionPage } from '~/features/auctions/AuctionPage';
import { getBids, getItem } from '~/features/catalog/api';
import { ListingPage, listingNoindex } from '~/features/catalog/ListingPage';
import { i18nFor, isLang } from '~/i18n';
import type { Route } from './+types/listing';

export const loader = ({ params }: Route.LoaderArgs) =>
  loadPublic(async () => {
    const item = await getItem(params.id);
    // An auction's page shows its bids so far (W3.5).
    return { item, bids: item.saleType === 'auction' ? await getBids(item.id) : undefined };
  });

export const meta = ({ loaderData, params }: Route.MetaArgs) => {
  const lang = isLang(params.lang) ? params.lang : 'ar';
  const { t } = i18nFor(lang);
  const item = loaderData?.item;
  if (!item) return [{ title: t('common.appName') }];
  return [
    { title: `${item.title[lang]} | ${t('common.appName')}` },
    ...(listingNoindex(item) ? [{ name: 'robots', content: 'noindex' }] : []),
  ];
};

// Prices and the listing's status change: no shared cache may keep the page (PATTERNS.md §4.6).
export const headers = () => ({ 'Cache-Control': 'no-cache' });

export default function Listing({ loaderData }: Route.ComponentProps) {
  const { item, bids } = loaderData;
  // A new page for each listing (another auction opened from here starts afresh).
  if (item.saleType === 'auction') return <AuctionPage key={item.id} initial={item} initialBids={bids} />;
  // A new page for each listing (a similar item opened from here starts at its first photo).
  return <ListingPage key={item.id} initial={item} />;
}

