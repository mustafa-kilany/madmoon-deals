// Edit a listing: the app's frontend/src/features/listings/screens/EditListingScreen.tsx in a browser
// (PLAN.md W6.3, DESIGN.md §6.16). While it's on sale: photos, title, description, price, condition and
// the pickup for the courier. The category, type, brand and model show but can't change (a test report is
// for one device: withdraw and list it again instead). An auction with bids keeps what people bid on: only
// the pickup can change. The pickup is never sent back by the API, so its fields start empty: empty keeps
// it. Save stays off until everything passes the app's rules, with the app's "Still needed" line under it.
// Withdraw (red, asks first) takes it off sale for good and goes to the account page, where my listings are.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { ADDRESS_MAX, ADDRESS_MIN, NOTES_MAX, normalizeJordanMobile } from '@app/lib/delivery';
import { DESCRIPTION_MAX, DESCRIPTION_MIN_WORDS, countWords, descriptionValid, titleValid } from '@app/lib/listing';
import type { Condition, Item } from '@app/lib/types';
import type { ListingPatch } from '@app/services/catalog/types';
import { errorMessageKey } from '~/api/client';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { EmptyState } from '~/components/EmptyState';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { TextField } from '~/components/ui/TextField';
import { useCategories, useCategoryFilters, useItem } from '~/features/catalog/hooks';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { toast } from '~/stores/toast';
import { PhotoBox } from './components/PhotoBox';
import { CONDITIONS, TITLE_MAX, parseJodToFils } from './form';
import { usePhotoUploads, useUpdateListing, useWithdrawListing } from './hooks';

/** What the form can still be missing, in its order: the app's addListing.need.* words. */
type Need = 'photos' | 'title' | 'description' | 'price' | 'startingBid' | 'pickupAddress' | 'pickupPhone';

const jod = (fils: number) => String(fils / 1000);

export function EditListingPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { id = '' } = useParams();
  const user = useUser();
  const { data: item, isPending, isError, refetch } = useItem(id);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('editListing.title')} border />
      {isPending ? (
        <StatusView status="loading" />
      ) : isError || !item || item.sellerId !== user?.id ? (
        isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : (
          <EmptyState icon="Tag" title={t('web.notFound')} action={{ label: t('web.goHome'), to: urls.home(lang) }} />
        )
      ) : item.status !== 'active' ? (
        <EmptyState icon="Tag" title={t('listing.unavailable')} action={{ label: t('sales.title'), to: urls.sales(lang) }} />
      ) : (
        <EditForm item={item} />
      )}
    </div>
  );
}

function EditForm({ item }: { item: Item }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const update = useUpdateListing();
  const withdraw = useWithdrawListing();
  const { data: categories = [] } = useCategories();
  const { data: categoryFilters } = useCategoryFilters();
  const locked = (item.auction?.bidCount ?? 0) > 0;
  const auction = item.saleType === 'auction';

  const original = item.imageUrls?.length ? item.imageUrls : [item.imageUrl];
  const uploads = usePhotoUploads(original);
  const [title, setTitle] = useState(localized(item.title));
  const [description, setDescription] = useState(item.description);
  const [price, setPrice] = useState(jod(item.priceFils));
  const [condition, setCondition] = useState<Condition>(item.condition);
  const [pickupPhone, setPickupPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupNotes, setPickupNotes] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const words = countWords(description);
  const priceFils = parseJodToFils(price);
  const photosReady = uploads.photos.length > 0 && uploads.photos.every(photo => photo.status === 'done');
  const changingPickup = !!(pickupPhone.trim() || pickupAddress.trim());
  const phoneOk = !!normalizeJordanMobile(pickupPhone);
  const addressOk = pickupAddress.trim().length >= ADDRESS_MIN;

  const needs: Need[] = [];
  if (!locked) {
    if (!photosReady) needs.push('photos');
    if (!titleValid(title)) needs.push('title');
    if (!descriptionValid(description)) needs.push('description');
    if (!priceFils) needs.push(auction ? 'startingBid' : 'price');
  }
  if (changingPickup) {
    if (!addressOk) needs.push('pickupAddress');
    if (!phoneOk) needs.push('pickupPhone');
  }

  const category = categories.find(c => c.id === item.category);
  const type = categoryFilters?.[item.category]?.types.find(candidate => candidate.id === item.type);
  const fixed = [
    { label: t('addListing.category'), value: category ? localized(category.name) : item.category },
    { label: t('addListing.itemType'), value: type ? localized(type.name) : item.type },
    ...(item.brand ? [{ label: t('addListing.brand'), value: item.brand }] : []),
    ...(item.model ? [{ label: t('addListing.model'), value: item.model }] : []),
  ];

  const save = () => {
    if (needs.length || update.isPending) return;
    const patch: ListingPatch = {};
    if (!locked) {
      const urlsNow = uploads.photos.map(photo => photo.url!);
      if (urlsNow.join() !== original.join()) patch.imageUrls = urlsNow;
      if (title.trim() !== localized(item.title)) Object.assign(patch, { titleAr: title.trim(), titleEn: title.trim() });
      if (description.trim() !== item.description) patch.description = description.trim();
      if (priceFils !== item.priceFils) patch.priceFils = priceFils;
      if (condition !== item.condition) patch.condition = condition;
    }
    if (changingPickup) patch.pickup = { phone: pickupPhone.trim(), address: pickupAddress.trim(), notes: pickupNotes.trim() || undefined };
    const back = () => void navigate(urls.listing(lang, item.id));
    if (!Object.keys(patch).length) return back();
    update.mutate(
      { id: item.id, ...patch },
      {
        onSuccess: () => {
          toast.success(t('editListing.saved'));
          back();
        },
        onError: error => toast.error(t(errorMessageKey(error))),
      },
    );
  };

  const doWithdraw = () =>
    withdraw.mutate(item.id, {
      onSuccess: () => {
        setConfirmWithdraw(false);
        toast.success(t('editListing.withdrawn'));
        void navigate(urls.account(lang), { replace: true });
      },
      onError: error => toast.error(t(errorMessageKey(error))),
    });

  const label = 'font-sans-bold text-sm text-brand-espresso';
  const stillNeeded = needs.length
    ? t('addListing.stillNeeded', {
        list: needs.map(need => t(`addListing.need.${need}`, { min: DESCRIPTION_MIN_WORDS })).join(t('addListing.listSeparator')),
      })
    : undefined;

  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        save();
      }}
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pb-10 pt-5 lg:px-8"
    >
      {/* What can't change: shown, not editable. */}
      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-brand-border bg-brand-surface p-4" data-testid="edit-fixed">
        {fixed.map(row => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="font-sans-bold text-xs text-brand-warmgray">{row.label}</dt>
            <dd dir="auto" className="truncate font-sans-bold text-sm text-brand-espresso">
              <bdi>{row.value}</bdi>
            </dd>
          </div>
        ))}
      </dl>

      {locked ? (
        <p role="note" className="rounded-xl bg-brand-warning-soft p-3 text-sm text-brand-warning-text">
          {t('editListing.lockedByBids')}
        </p>
      ) : (
        <>
          <PhotoBox
            photos={uploads.photos}
            onAdd={uploads.add}
            onRetry={uploads.retry}
            onRemove={uploads.remove}
            onMove={uploads.move}
            error={uploads.photos.length ? undefined : t('addListing.photoRequired')}
          />
          <TextField
            autoDirection
            label={t('addListing.title')}
            value={title}
            onChange={event => setTitle(event.target.value)}
            maxLength={TITLE_MAX}
            error={titleValid(title) ? undefined : t('web.sell.titleRequired', { max: TITLE_MAX })}
          />
          <TextField
            multiline
            autoDirection
            label={t('addListing.description')}
            value={description}
            onChange={event => setDescription(event.target.value)}
            hint={words < DESCRIPTION_MIN_WORDS ? t('addListing.descriptionWords', { n: words, min: DESCRIPTION_MIN_WORDS }) : undefined}
            error={descriptionValid(description) ? undefined : t('addListing.descriptionTooShort', { min: DESCRIPTION_MIN_WORDS })}
            maxLength={DESCRIPTION_MAX}
            showCount
            rows={6}
          />
          <TextField
            label={t(auction ? 'addListing.startingBidJod' : 'addListing.priceJod')}
            value={price}
            onChange={event => setPrice(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            ltr
            error={priceFils ? undefined : t('addListing.priceError')}
          />
          <div className="flex flex-col gap-2">
            <p className={label} id="edit-condition">
              {t('addListing.condition')}
            </p>
            <div role="group" aria-labelledby="edit-condition" className="flex flex-wrap gap-2">
              {CONDITIONS.map(c => (
                <Chip key={c} label={t(`condition.${c}`)} selected={condition === c} onClick={() => setCondition(c)} />
              ))}
            </div>
          </div>
        </>
      )}

      <section aria-labelledby="edit-pickup-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="edit-pickup-title" className={label}>
            {t('addListing.pickupTitle')}
          </h2>
          <p className="text-xs text-brand-warmgray">{t('editListing.pickupKeep')}</p>
        </div>
        <TextField
          autoDirection
          label={t('addListing.pickupAddress')}
          value={pickupAddress}
          onChange={event => setPickupAddress(event.target.value)}
          maxLength={ADDRESS_MAX}
          autoComplete="street-address"
          error={changingPickup && !addressOk ? t('addListing.pickupAddressError') : undefined}
        />
        <TextField
          label={t('addListing.pickupPhone')}
          value={pickupPhone}
          onChange={event => setPickupPhone(event.target.value)}
          placeholder="079 123 4567"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          ltr
          error={changingPickup && !phoneOk ? t('addListing.pickupPhoneError') : undefined}
        />
        <TextField
          autoDirection
          label={t('addListing.pickupNotes')}
          value={pickupNotes}
          onChange={event => setPickupNotes(event.target.value)}
          maxLength={NOTES_MAX}
        />
      </section>

      <div className="mt-2 flex flex-col gap-2">
        <Button
          type="submit"
          size="lg"
          icon="Check"
          className="w-full"
          label={t('editListing.save')}
          disabled={needs.length > 0}
          loading={update.isPending}
          aria-describedby={stillNeeded ? 'edit-missing' : undefined}
        />
        {stillNeeded && (
          <p id="edit-missing" aria-live="polite" className="text-center font-sans-bold text-xs text-brand-warmgray">
            {stillNeeded}
          </p>
        )}
      </div>
      {!locked && <Button variant="danger" label={t('editListing.withdraw')} onClick={() => setConfirmWithdraw(true)} />}

      <ConfirmDialog
        open={confirmWithdraw}
        question={t('editListing.withdrawTitle')}
        body={t('editListing.withdrawBody')}
        confirmLabel={t('editListing.withdraw')}
        destructive
        loading={withdraw.isPending}
        onConfirm={doWithdraw}
        onCancel={() => setConfirmWithdraw(false)}
      />
    </form>
  );
}
