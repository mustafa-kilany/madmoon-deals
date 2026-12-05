// /ar/listing/<id> (PLAN.md W3.4, W-D19): one listing, rendered on the website's server so Google and
// WhatsApp see it. An unknown or withdrawn id is a real 404 (loadPublic: the API's NOT_FOUND), drawn by
// the error page. An auction at the same address is W3.5's page; until then it shows "coming soon",
// noindex. Reserved and sold listings stay out of Google too (PATTERNS.md §10); W3.6 adds the rest of the
// head (description, Open Graph, Product data).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { loadPublic } from '~/api/loadPublic';
import { getItem } from '~/features/catalog/api';
import { ListingPage, listingNoindex } from '~/features/catalog/ListingPage';
import { useLang } from '~/hooks/useLang';
import { i18nFor, isLang } from '~/i18n';
import { urls } from '~/lib/urls';
import type { Route } from './+types/listing';

export const loader = ({ params }: Route.LoaderArgs) => loadPublic(async () => ({ item: await getItem(params.id) }));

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
  const { item } = loaderData;
  if (item.saleType === 'auction') return <AuctionComingSoon />;
  // A new page for each listing (a similar item opened from here starts at its first photo).
  return <ListingPage key={item.id} initial={item} />;
}

/** The auction page is W3.5's: until then, the "coming soon" content, inside the frame. */
function AuctionComingSoon() {
  const { t } = useTranslation();
  const lang = useLang();
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="font-heading-bold text-xl">{t('common.comingSoon')}</h1>
      <Link to={urls.home(lang)} className="flex min-h-11 items-center font-sans-semibold text-brand-primary hover:underline">
        {t('web.goHome')}
      </Link>
    </div>
  );
}
