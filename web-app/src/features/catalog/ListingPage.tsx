// A fixed-price listing: the app's ProductScreen (frontend/src/features/catalog/screens/ProductScreen.tsx)
// in a browser, DESIGN.md §6.6. The server sends the whole page (the route's loader read the listing);
// the browser keeps it fresh (useItem, seeded with the loader's copy, so nothing is fetched twice).
//
// Phone: the photo full width with the floating back, share and save buttons, everything else under it,
// and the buy bar fixed at the bottom. Computer (1024 px and up): 12 columns, the photos, the description
// and similar items in 7; status, title, price, the cards, the seller and the buy buttons in 5 beside
// them, staying in view (lg:sticky lg:top-20).
//
// Opening it counts a view (POST /listings/:id/views, from the browser) and adds it to recently viewed,
// as the app's useOpenItem does when a listing opens.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatJOD, jod } from '@app/lib/money';
import { placeLabel } from '@app/lib/places';
import type { Item } from '@app/lib/types';
import { BackButton } from '~/components/BackButton';
import { ConditionTag } from '~/components/ConditionTag';
import { Icon } from '~/components/icons/Icon';
import { ItemRail } from '~/components/ItemRail';
import { Price } from '~/components/Price';
import { ReadMoreText } from '~/components/ReadMoreText';
import { Badge } from '~/components/ui/Badge';
import { Card } from '~/components/ui/Card';
import { Heading } from '~/components/ui/Text';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useHistoryStore } from '~/stores/history';
import { recordView } from './api';
import { BuyBar, useListingActions } from './components/BuyBar';
import { ListingGallery } from './components/ListingGallery';
import { RefurbishedGuarantee } from './components/RefurbishedGuarantee';
import { SellerCard } from './components/SellerCard';
import { ShareSaveButtons } from './components/ShareSaveButtons';
import { TestReportSheet } from './components/TestReportSheet';
import { useItem } from './hooks';
import { useSimilarItems } from './similar';

/** Opening a listing (an auction too, W3.5): remember it in "Recently viewed" and count the view (the app's useOpenItem). */
export function useOpenListing(id: string) {
  const addRecentItem = useHistoryStore(s => s.addRecentItem);
  useEffect(() => {
    addRecentItem(id);
    // A missed view count isn't worth bothering anyone about.
    recordView(id).catch(() => {});
  }, [id, addRecentItem]);
}

export function ListingPage({ initial }: { initial: Item }) {
  const { data } = useItem(initial.id, { initial });
  const item = data ?? initial;
  useOpenListing(item.id);
  return <ListingDetail item={item} />;
}

export function ListingDetail({ item }: { item: Item }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const [selected, setSelected] = useState(0);
  const actions = useListingActions(item);

  const title = localized(item.title);
  // Every photo, full size (a card only has the cover).
  const gallery = item.imageUrls?.length ? item.imageUrls : [item.imageUrl];
  // The same kind of item at a similar price, e.g. other cars around 10,000 JOD.
  const similar = useSimilarItems(item, 'price');

  const reportLink = (className: string) =>
    !actions.isMine && (
      <Link
        to={actions.report}
        className={`min-h-11 items-center gap-2 self-start font-sans-bold text-xs text-brand-warmgray hover:underline ${className}`}
      >
        <Icon name="Flag" size={16} />
        {t('listing.report')}
      </Link>
    );

  return (
    <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-12 lg:gap-x-8 lg:px-8 lg:pt-8 lg:pb-12">
      {/* Start column on a computer: the photos. */}
      <div className="lg:col-span-7 lg:col-start-1 lg:row-start-1">
        <ListingGallery
          photos={gallery}
          title={title}
          selected={Math.min(selected, gallery.length - 1)}
          onSelect={setSelected}
          overlay={
            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(12px,env(safe-area-inset-top))] lg:hidden">
              <BackButton variant="floating" />
              <ShareSaveButtons id={item.id} title={title} priceFils={item.priceFils} variant="floating" />
            </div>
          }
        />
      </div>

      {/* End column on a computer, staying in view: everything about buying it. */}
      <div className="flex flex-col gap-5 p-5 lg:col-span-5 lg:col-start-8 lg:row-span-3 lg:row-start-1 lg:self-start lg:p-0 lg:sticky lg:top-20">
        <div>
          {/* The phone has it over the photo. */}
          <div className="mb-2 hidden lg:flex">
            <BackButton />
          </div>
          {item.status !== 'active' && (
            <Badge label={t(`listing.${item.status}`)} tone={item.status === 'sold' ? 'neutral' : 'warning'} className="mb-2" />
          )}
          <div className="flex items-start gap-3">
            <Heading level={1} className="flex-1 text-2xl leading-tight">
              {title}
            </Heading>
            <div className="hidden lg:block">
              <ShareSaveButtons id={item.id} title={title} priceFils={item.priceFils} variant="plain" />
            </div>
          </div>
          <Price fils={item.priceFils} className="mt-2 text-3xl text-brand-primary-text" unitClassName="text-lg" />
        </div>

        <div className="flex gap-3">
          <Card className="flex-1 p-3">
            <p className="font-sans-bold text-[11px] text-brand-warmgray">{t('product.condition')}</p>
            <div className="mt-1 flex">
              <ConditionTag condition={item.condition} size="md" />
            </div>
          </Card>
          <Card className="flex-1 p-3">
            <p className="font-sans-bold text-[11px] text-brand-warmgray">{t('product.location')}</p>
            <p className="mt-0.5 flex items-center gap-1">
              <Icon name="MapPin" size={14} className="shrink-0 text-brand-primary-text" />
              <span className="font-sans-bold text-sm text-brand-espresso">{placeLabel(item.location, localized)}</span>
            </p>
          </Card>
        </div>

        {item.refurbished && <RefurbishedGuarantee brand={item.brand} warrantyMonths={item.refurbished.warrantyMonths} />}

        {item.testCertificate && <TestReportSheet certificate={item.testCertificate} />}

        {/* The seller's settings screenshot matched the listing: weaker than a shop's test, and it says so. */}
        {item.deviceProof && (
          <Card className="flex items-center gap-3 p-3" data-testid="device-proof">
            <Icon name="ClipboardCheck" size={20} className="shrink-0 text-brand-primary-text" />
            <div className="min-w-0 flex-1">
              <p className="font-sans-bold text-sm text-brand-espresso">{t('certificate.detailsChecked')}</p>
              <p className="mt-0.5 font-sans-medium text-xs text-brand-espresso">
                <bdi>{[item.deviceProof.device, ...item.deviceProof.specs].filter(Boolean).join(' · ')}</bdi>
              </p>
              <p className="mt-0.5 font-sans-medium text-xs text-brand-warmgray">{t('certificate.detailsCheckedHint')}</p>
            </div>
          </Card>
        )}

        {item.brand && (
          <Card className="p-3">
            <p className="font-sans-bold text-[11px] text-brand-warmgray">{t('product.brand')}</p>
            <p className="mt-0.5 font-sans-bold text-sm text-brand-espresso">{[item.brand, item.model].filter(Boolean).join(' · ')}</p>
          </Card>
        )}

        <div className="flex gap-2">
          <Card className="flex flex-1 items-center gap-2 p-3">
            <Icon name="Shield" size={20} className="shrink-0 text-brand-primary-text" />
            <p className="flex-1 font-sans-bold text-[11px] leading-tight text-brand-espresso">{t('product.buyerProtection')}</p>
          </Card>
          <Card className="flex flex-1 items-center gap-2 p-3">
            <Icon name="Truck" size={20} className="shrink-0 text-brand-primary-text" />
            <p className="flex-1 font-sans-bold text-[11px] leading-tight text-brand-espresso">{t('product.delivery48h')}</p>
          </Card>
        </div>

        <SellerCard item={item} />

        <BuyBar item={item} variant="column" />
        {reportLink('hidden lg:flex')}
      </div>

      {/* Start column again on a computer: the description, then similar items. */}
      <div className="flex flex-col gap-5 px-5 pb-5 lg:col-span-7 lg:col-start-1 lg:row-start-2 lg:mt-8 lg:px-0">
        {item.description && (
          // A framed box of its own, as on an auction's page.
          <Card as="section" className="border border-brand-border p-5 lg:p-7">
            <Heading level={2} className="mb-3 border-b border-brand-border pb-3 text-lg lg:text-xl">
              {t('product.description')}
            </Heading>
            <ReadMoreText text={item.description} className="font-sans-medium text-base leading-relaxed text-brand-espresso" />
          </Card>
        )}
        {reportLink('flex lg:hidden')}
      </div>

      {similar.items.length > 0 && (
        <section className="px-5 pb-5 lg:col-span-7 lg:col-start-1 lg:row-start-3 lg:px-0">
          <Heading level={2} className="text-base">
            {t('product.similar')}
          </Heading>
          <p className="mb-3 mt-0.5 font-sans-medium text-xs text-brand-warmgray">
            {similar.fallback
              ? t('product.similarCategory')
              : t('product.similarPrice', { min: formatJOD(jod(similar.range.min), lang), max: formatJOD(jod(similar.range.max), lang) })}
          </p>
          <ItemRail items={similar.items} size="sm" />
        </section>
      )}

      <BuyBar item={item} variant="fixed" />
    </div>
  );
}
