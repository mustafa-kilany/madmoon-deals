import { useTranslation } from 'react-i18next';
import { emptyFilters } from '@app/lib/browsing';
import { formatJOD } from '@app/lib/money';
import type { ListingQuery } from '@app/lib/types';
import { loadPublic } from '~/api/loadPublic';
import { searchListings } from '~/features/catalog/api';
import { useListings } from '~/features/catalog/hooks';
import { i18nFor, isLang, type Lang } from '~/i18n';
import type { Route } from './+types/home';

// Placeholder until W3.2 (the real home page). It shows the data pattern every public page uses
// (PATTERNS.md §4.3): the loader reads the listings on the website's server, so the page arrives
// whole (Google, WhatsApp, JavaScript off), and the same page seeds the browser's cache.

const HOME_QUERY: ListingQuery = { format: 'all', sort: 'recommended', filters: emptyFilters() };
const SHOWN = 8;

export const loader = () => loadPublic(async () => ({ listings: await searchListings(HOME_QUERY) }));

export const meta = ({ params }: Route.MetaArgs) => {
  const { t } = i18nFor(isLang(params.lang) ? params.lang : 'ar');
  return [{ title: t('common.appName') }];
};

export default function Home({ loaderData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const lang: Lang = isLang(params.lang) ? params.lang : 'ar';
  const { items } = useListings(HOME_QUERY, { initial: loaderData.listings });
  return (
    <main className="mx-auto max-w-7xl px-5 py-10">
      <h1 className="font-heading-black text-3xl">{t('common.appName')}</h1>
      <p className="mt-3 text-brand-warmgray">{t('common.comingSoon')}</p>
      <h2 className="mt-8 font-heading-bold text-xl">{t('web.latestListings')}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" data-testid="listings">
        {items.slice(0, SHOWN).map(item => (
          <li key={item.id} className="overflow-hidden rounded-2xl border border-brand-border bg-brand-surface">
            <img src={item.imageUrl} alt="" width={300} height={300} loading="lazy" className="aspect-square w-full object-cover" />
            <div className="p-3">
              <p className="line-clamp-2 font-sans-semibold text-sm">{item.title[lang]}</p>
              <p className="mt-1 font-sans-bold text-brand-primary">
                <span dir="ltr">{formatJOD(item.priceFils, lang)}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
