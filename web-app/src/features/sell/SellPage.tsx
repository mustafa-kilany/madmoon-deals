// The sell form: the app's frontend/src/features/listings/screens/AddListingScreen.tsx in a browser
// (PLAN.md W6.1, DESIGN.md §6.15). The same parts in the same order: photos, title, description,
// category → type, condition, brand → model, the shop's test report when the type needs one (W6.2),
// the area, the pickup for the courier, fixed price or auction, Publish. Then the new listing opens.
//
// Publish stays off until every part passes the app's rules (DESIGN.md §6.15, the owner's choice); a line
// under it says what's still missing. Each field's message shows once it has been changed or left. The server checks everything again: a VALIDATION answer naming a field lands on
// that field. Work in progress asks before the page is left (PATTERNS.md §7). The values are React Hook
// Form's and the rules form.ts's Zod schema (W-D21); which messages show is this page's own, as it covers the
// photos and the test report too.
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBlocker, useNavigate } from 'react-router';
import { DESCRIPTION_MAX, DESCRIPTION_MIN_WORDS, countWords, needsTestCertificate } from '@app/lib/listing';
import { ADDRESS_MAX, NOTES_MAX } from '@app/lib/delivery';
import type { CategoryId, SaleType } from '@app/lib/types';
import { ApiError, errorMessageKey } from '~/api/client';
import { CityPicker } from '~/components/CityPicker';
import { PageHeader } from '~/components/PageHeader';
import { SearchablePicker } from '~/components/SearchablePicker';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { Select } from '~/components/ui/Select';
import { TextField } from '~/components/ui/TextField';
import { useCategories, useCategoryFilters, useCities } from '~/features/catalog/hooks';
import { useLang, useLocalized } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { toast } from '~/stores/toast';
import { PhotoBox } from './components/PhotoBox';
import { deviceInText, type ProofKind } from '@app/lib/deviceProof';
import type { ReadText } from '@app/lib/shopReport';
import { TestCertificateField } from './TestCertificateField';
import { canReadHere, readPhotoHere, readProofHere } from './readHere';
import { certificateStatus, deviceKey, useTestCertificate, type CertificateDevice } from './certificate';
import {
  CONDITIONS,
  DURATIONS,
  FIELD_ORDER,
  TITLE_MAX,
  auctionEnd,
  findProblems,
  firstProblem,
  loadPickup,
  parseJodToFils,
  savePickup,
  serverProblems,
  type FieldKey,
  type Problem,
  type Problems,
  type SellFields,
} from './form';
import { useCreateListing, usePhotoUploads } from './hooks';

/** Each part's name in the "still needed" line under Publish: its label, as the page shows it. */
const partName = {
  photos: 'web.sell.partPhotos',
  title: 'addListing.title',
  description: 'addListing.description',
  type: 'addListing.itemType',
  brand: 'web.sell.partBrand', // its label without “(optional)”: here the brand is needed
  model: 'addListing.model',
  certificate: 'certificate.proofTitle',
  location: 'addListing.location',
  pickupAddress: 'addListing.pickupAddress',
  pickupPhone: 'addListing.pickupPhone',
  pickupNotes: 'addListing.pickupNotes',
  price: 'addListing.priceJod',
  startingBid: 'addListing.startingBidJod',
  increment: 'addListing.minIncrementJod',
  duration: 'addListing.auctionDuration',
} as const satisfies Record<FieldKey, string>;

/** Where the focus goes for each part of the form. */
const fieldId = (key: FieldKey) => `sell-${key}`;

export function SellPage() {
  const { t } = useTranslation();
  const categories = useCategories();
  const categoryFilters = useCategoryFilters();
  const cities = useCities();
  const queries = [categories, categoryFilters, cities];

  return (
    <>
      <PageHeader title={t('screens.addListing')} />
      {queries.some(q => q.isError) ? (
        <StatusView status="error" onRetry={() => queries.forEach(q => q.isError && q.refetch())} />
      ) : queries.some(q => q.isPending) ? (
        <StatusView status="loading" />
      ) : (
        <SellForm />
      )}
    </>
  );
}

function SellForm() {
  const { t } = useTranslation();
  const lang = useLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const user = useUser();
  const { data: categories = [] } = useCategories();
  const { data: categoryFilters } = useCategoryFilters();
  const { data: cities = [] } = useCities();
  const createListing = useCreateListing();
  const uploads = usePhotoUploads();
  const certificate = useTestCertificate();
  const [proofKind, setProofKind] = useState<ProofKind>('device_screenshot');
  // This page is only drawn in the browser (after /me), so the computer can be asked here.
  const [readsHere] = useState(canReadHere);
  const [reading, setReading] = useState(false);
  const readingFor = useRef('');

  // This person's last place and pickup (the page shows only once /me has answered, in the browser).
  const [saved] = useState(() => (user ? loadPickup(user.id) : {}));
  const [defaults] = useState<SellFields>(() => ({
    title: '',
    description: '',
    category: categories[0]?.id ?? 'mobiles',
    type: '',
    condition: 'excellent',
    brand: '',
    model: '',
    cityId: saved.cityId ?? user?.cityId ?? cities[0]?.id ?? '',
    saleType: 'fixed',
    price: '',
    startingBid: '',
    increment: '1',
    duration: '3',
    pickupAddress: saved.address ?? '',
    pickupPhone: saved.phone ?? '',
    pickupNotes: saved.notes ?? '',
  }));
  const { control, setValue } = useForm<SellFields>({ defaultValues: defaults });
  // Every value, as the page draws it (all of them have a default, so none is missing).
  const fields = useWatch({ control, defaultValue: defaults }) as SellFields;
  // A field's message shows once it has been changed or left (blur), or after a press of Publish.
  const [touched, setTouched] = useState<ReadonlySet<FieldKey>>(() => new Set());
  const touch = (...keys: FieldKey[]) =>
    setTouched(current => (keys.every(key => current.has(key)) ? current : new Set([...current, ...keys])));
  const [fromServer, setFromServer] = useState<Problems>({});
  const [sendError, setSendError] = useState<string>();
  const sent = useRef(false);

  const types = categoryFilters?.[fields.category as CategoryId]?.types ?? [];
  const activeType = types.some(type => type.id === fields.type) ? fields.type : (types[0]?.id ?? 'general');
  const typeInfo = types.find(type => type.id === activeType);
  const brandOptions = typeInfo?.brands ?? [];
  const modelOptions = (fields.brand && typeInfo?.models?.[fields.brand]) || [];
  const needsCertificate = needsTestCertificate(typeInfo);

  // What the listing and the test report's check both send (the app's `device`).
  const brand = fields.brand.trim();
  const device: CertificateDevice = {
    category: fields.category as CategoryId,
    type: activeType,
    brand: brand || undefined,
    model: (brand && fields.model.trim()) || undefined,
  };
  const reportStatus = certificateStatus(certificate.certificate, deviceKey(device));

  const local = findProblems(
    fields,
    uploads.photos.map(photo => photo.status),
    needsCertificate,
    reportStatus === 'passed',
    proofKind,
  );
  const problems: Problems = {
    ...Object.fromEntries(Object.entries(local).filter(([key]) => key !== 'certificate' && touched.has(key as FieldKey))),
    // The test report's line shows from the start, until a photo is there (its box then says how the check went).
    ...(local.certificate && (reportStatus === 'none' || local.certificate === 'certificateNeedsShop') && { certificate: local.certificate }),
    ...fromServer,
  };
  // Publish stays off until everything passes the app's rules (DESIGN.md §6.15); the line under it says what's missing.
  const missing = FIELD_ORDER.filter(key => local[key]);
  const ready = missing.length === 0;

  const words = countWords(fields.description);
  const dirty =
    uploads.photos.length > 0 ||
    [fields.title, fields.description, fields.price, fields.startingBid].some(value => value.trim() !== '');

  // Leaving with unsaved work asks first: the browser's own question when the tab closes or reloads,
  // and the same question for a move inside the site.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !sent.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(t('web.sell.leaveConfirm'))) blocker.proceed();
    else blocker.reset();
  }, [blocker, t]);
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => {
      if (sent.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);

  /** Changes fields; whatever the server said about them no longer holds. */
  // Typed text (title, description) waits for the field to be left, so the word count shows while typing.
  const change = (patch: Partial<SellFields>, about: FieldKey[] = [], touchNow = true) => {
    for (const [key, value] of Object.entries(patch) as [keyof SellFields, string][]) setValue(key, value, { shouldDirty: true });
    if (touchNow && about.length) touch(...about);
    if (about.some(key => fromServer[key])) {
      setFromServer(current => Object.fromEntries(Object.entries(current).filter(([key]) => !about.includes(key as FieldKey))));
    }
  };
  // Brands and models belong to the type, so a new category or type starts them over.
  const changeType = (patch: Partial<SellFields>) => change({ ...patch, brand: '', model: '' }, ['type', 'brand', 'model', 'certificate']);
  // Picking a model fills an empty title ("Toyota Camry"), as the app does.
  const chooseModel = (model: string) => {
    const title =
      model && !fields.title.trim() ? (model.startsWith(fields.brand) ? model : `${fields.brand} ${model}`) : fields.title;
    change({ model, title }, ['model', 'title']);
  };

  const focus = (key: FieldKey | undefined) => {
    if (key) document.getElementById(fieldId(key))?.focus();
  };

  const message = (problem: Problem | undefined): string | undefined => {
    switch (problem) {
      case undefined:
        return undefined;
      case 'photoRequired':
        return t('addListing.photoRequired');
      case 'photosPending':
        return t('web.sell.photosPending');
      case 'titleRequired':
        return t('web.sell.titleRequired', { max: TITLE_MAX });
      case 'brandRequired':
        return t('web.sell.brandRequired');
      case 'descriptionTooShort':
        return t('addListing.descriptionTooShort', { min: DESCRIPTION_MIN_WORDS });
      case 'certificateMissing':
        return t(proofKind === 'device_screenshot' ? 'web.sell.screenshotMissing' : 'certificate.missing');
      case 'certificateNeedsShop':
        return t('certificate.needsShop');
      case 'pickupAddress':
        return t('addListing.pickupAddressError');
      case 'pickupPhone':
        return t('addListing.pickupPhoneError');
      case 'priceRequired':
        return t('web.sell.priceRequired');
      case 'incrementTooLow':
        return t('web.sell.incrementTooLow');
      case 'invalid':
        return t('errors.VALIDATION');
    }
  };
  const errorOf = (key: FieldKey) => message(problems[key]);
  const missingLine = ready
    ? undefined
    : t('web.sell.stillNeeded', {
        parts: new Intl.ListFormat(lang, { type: 'conjunction' }).format(missing.map(key => t(partName[key]))),
      });

  const deviceNow = deviceKey(device);
  useEffect(() => {
    readingFor.current = deviceNow;
  }, [deviceNow]);

  /** This computer reads the photo first: it fills in a brand or model not chosen yet, and what it read goes with the photo. */
  const pickProof = async (file: File) => {
    let { brand: name, model: exact } = device;
    let read: ReadText[] = [];
    if (readsHere && typeInfo) {
      certificate.clear(); // a photo being replaced: its result isn't this one's
      setReading(true);
      const page = await readPhotoHere(file);
      const found = page && (!name || (!exact && typeInfo.models?.[name])) ? deviceInText(page.text, typeInfo) : undefined;
      const seen = found && (!name || found.brand === name) ? { brand: found.brand, model: exact ?? found.model } : { brand: name, model: exact };
      if (page && seen.brand) read = await readProofHere(page, file, proofKind, { brand: seen.brand, model: seen.model, knownModels: typeInfo.models?.[seen.brand] ?? [] });
      setReading(false);
      // The seller chose something else meanwhile: theirs wins, and they add the photo again.
      if (readingFor.current !== deviceNow) return;
      if (found && (!name || found.brand === name)) {
        name = found.brand;
        exact ??= found.model;
        const title = exact && !fields.title.trim() ? (exact.startsWith(name) ? exact : `${name} ${exact}`) : fields.title;
        change({ brand: name, model: exact ?? '', title }, ['brand', 'model', 'certificate']);
      }
    }
    if (name) certificate.pick(file, proofKind, { ...device, brand: name, model: exact }, read);
    else toast.error(t('web.sell.brandNotRead'));
  };

  const publish = () => {
    if (createListing.isPending) return;
    setSendError(undefined);
    touch(...FIELD_ORDER);
    setFromServer({});
    const first = firstProblem(local);
    if (first) {
      focus(first);
      return;
    }
    const auction = fields.saleType === 'auction';
    createListing.mutate(
      {
        ...device,
        titleAr: fields.title.trim(),
        titleEn: fields.title.trim(),
        priceFils: parseJodToFils(auction ? fields.startingBid : fields.price)!,
        imageUrls: uploads.photos.map(photo => photo.url!),
        condition: fields.condition,
        description: fields.description.trim(),
        // The passed report for this device; the server checks it again and uses it up.
        testCertificateId: needsCertificate ? certificate.certificate?.check?.id : undefined,
        locationId: fields.cityId,
        saleType: fields.saleType,
        auctionEndsAt: auction ? auctionEnd(fields.duration) : undefined,
        incrementFils: auction ? parseJodToFils(fields.increment) : undefined,
        pickup: {
          phone: fields.pickupPhone.trim(),
          address: fields.pickupAddress.trim(),
          notes: fields.pickupNotes.trim() || undefined,
        },
      },
      {
        onSuccess: item => {
          sent.current = true;
          if (user) {
            savePickup(user.id, {
              cityId: fields.cityId,
              address: fields.pickupAddress.trim(),
              phone: fields.pickupPhone.trim(),
              notes: fields.pickupNotes.trim(),
            });
          }
          toast.success(t('addListing.success'));
          void navigate(urls.listing(lang, item.id), { replace: true });
        },
        onError: error => {
          const named = error instanceof ApiError && error.code === 'VALIDATION' ? serverProblems(error.message, fields.saleType) : {};
          const at = firstProblem(named);
          if (at) {
            setFromServer(named);
            // After React has drawn the message, so it's read with the field.
            requestAnimationFrame(() => focus(at));
          } else {
            setSendError(t(errorMessageKey(error)));
          }
        },
      },
    );
  };

  const label = 'font-sans-bold text-sm text-brand-espresso';
  const choice = (selected: boolean) =>
    `flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border p-3 font-sans-bold text-xs text-brand-espresso hover:border-brand-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
      selected ? 'border-brand-primary bg-brand-success-soft' : 'border-brand-border bg-brand-surface'
    }`;

  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        publish();
      }}
      className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pb-10 pt-5 lg:px-8"
    >
      <PhotoBox
        photos={uploads.photos}
        onAdd={files => {
          touch('photos');
          return uploads.add(files);
        }}
        onRetry={uploads.retry}
        onRemove={id => {
          touch('photos');
          uploads.remove(id);
        }}
        onMove={uploads.move}
        error={errorOf('photos')}
      />

      <TextField
        id={fieldId('title')}
        onBlur={() => touch('title')}
        autoDirection
        label={t('addListing.title')}
        value={fields.title}
        onChange={event => change({ title: event.target.value }, ['title'], false)}
        placeholder={t('addListing.titlePlaceholder')}
        maxLength={TITLE_MAX}
        error={errorOf('title')}
      />

      <TextField
        multiline
        id={fieldId('description')}
        onBlur={() => touch('description')}
        autoDirection
        label={t('addListing.description')}
        value={fields.description}
        onChange={event => change({ description: event.target.value }, ['description'], false)}
        placeholder={t('addListing.descriptionPlaceholder')}
        hint={
          words < DESCRIPTION_MIN_WORDS ? t('addListing.descriptionWords', { n: words, min: DESCRIPTION_MIN_WORDS }) : t('addListing.descriptionHint')
        }
        error={errorOf('description')}
        maxLength={DESCRIPTION_MAX}
        showCount
        rows={6}
      />

      <div className="flex flex-col gap-2">
        <p className={label}>{t('addListing.category')}</p>
        <Select
          label={t('addListing.category')}
          value={fields.category}
          options={categories.map(category => ({ value: category.id, label: localized(category.name) }))}
          onChange={category => changeType({ category, type: '' })}
          size="md"
        />
      </div>

      {types.length > 0 && (
        <div id={fieldId('type')} tabIndex={-1} className="flex flex-col gap-2 rounded-xl outline-none">
          <p className={label}>{t('addListing.itemType')}</p>
          <Select
            label={t('addListing.itemType')}
            value={activeType}
            options={types.map(type => ({ value: type.id, label: localized(type.name) }))}
            onChange={type => changeType({ type })}
            size="md"
          />
          {errorOf('type') && <p className="font-sans-bold text-xs text-brand-danger-text">{errorOf('type')}</p>}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p className={label} id="sell-condition">
          {t('addListing.condition')}
        </p>
        <div role="group" aria-labelledby="sell-condition" className="flex flex-wrap gap-2">
          {CONDITIONS.map(condition => (
            <Chip
              key={condition}
              label={t(`condition.${condition}`)}
              selected={fields.condition === condition}
              onClick={() => change({ condition })}
            />
          ))}
        </div>
      </div>

      <div id={fieldId('brand')} tabIndex={-1} className="flex flex-col gap-2 rounded-xl outline-none">
        <p className={label}>{t('addListing.brand')}</p>
        <SearchablePicker
          label={t('addListing.brand')}
          value={fields.brand}
          options={brandOptions}
          onChange={brand => change({ brand, model: '' }, ['brand', 'model', 'certificate'])}
          placeholder={t('addListing.brandPlaceholder')}
        />
        {errorOf('brand') && <p className="font-sans-bold text-xs text-brand-danger-text">{errorOf('brand')}</p>}
      </div>

      {fields.brand !== '' && (
        <div id={fieldId('model')} tabIndex={-1} className="flex flex-col gap-2 rounded-xl outline-none">
          <p className={label}>{t('addListing.model')}</p>
          <SearchablePicker
            label={t('addListing.model')}
            value={fields.model}
            options={modelOptions}
            onChange={chooseModel}
            placeholder={t(modelOptions.length ? 'addListing.modelPlaceholder' : 'addListing.modelTypeIt')}
          />
          {errorOf('model') && <p className="font-sans-bold text-xs text-brand-danger-text">{errorOf('model')}</p>}
        </div>
      )}

      {needsCertificate && (
        <TestCertificateField
          id={fieldId('certificate')}
          kind={proofKind}
          onKind={kind => {
            setProofKind(kind);
            certificate.clear();
          }}
          type={activeType}
          readsHere={readsHere}
          reading={reading}
          ready={brand !== ''}
          certificate={certificate.certificate}
          status={reportStatus}
          error={errorOf('certificate')}
          onPick={file => void pickProof(file)}
          onRecheck={() => {
            if (device.brand) certificate.recheck({ ...device, brand: device.brand });
          }}
        />
      )}

      <div id={fieldId('location')} tabIndex={-1} className="flex flex-col gap-2 rounded-xl outline-none">
        <p className={label}>{t('addListing.location')}</p>
        <CityPicker label={t('addListing.location')} value={fields.cityId} onChange={cityId => change({ cityId }, ['location'])} />
        {errorOf('location') && <p className="font-sans-bold text-xs text-brand-danger-text">{errorOf('location')}</p>}
      </div>

      {/* The pickup: where the courier collects it after a sale. Never shown to buyers. */}
      <section aria-labelledby="sell-pickup-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="sell-pickup-title" className={label}>
            {t('addListing.pickupTitle')}
          </h2>
          <p className="text-xs text-brand-warmgray">{t('addListing.pickupExplain')}</p>
        </div>
        <TextField
          id={fieldId('pickupAddress')}
          onBlur={() => touch('pickupAddress')}
          autoDirection
          label={t('addListing.pickupAddress')}
          value={fields.pickupAddress}
          onChange={event => change({ pickupAddress: event.target.value }, ['pickupAddress'])}
          placeholder={t('addListing.pickupAddressPlaceholder')}
          maxLength={ADDRESS_MAX}
          autoComplete="street-address"
          error={errorOf('pickupAddress')}
        />
        <TextField
          id={fieldId('pickupPhone')}
          onBlur={() => touch('pickupPhone')}
          label={t('addListing.pickupPhone')}
          value={fields.pickupPhone}
          onChange={event => change({ pickupPhone: event.target.value }, ['pickupPhone'])}
          placeholder="079 123 4567"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          ltr
          error={errorOf('pickupPhone')}
        />
        <TextField
          id={fieldId('pickupNotes')}
          onBlur={() => touch('pickupNotes')}
          autoDirection
          label={t('addListing.pickupNotes')}
          value={fields.pickupNotes}
          onChange={event => change({ pickupNotes: event.target.value }, ['pickupNotes'])}
          placeholder={t('addListing.pickupNotesPlaceholder')}
          maxLength={NOTES_MAX}
          error={errorOf('pickupNotes')}
        />
      </section>

      <div className="flex flex-col gap-2">
        <p className={label} id="sell-sale-type">
          {t('addListing.saleType')}
        </p>
        <div role="radiogroup" aria-labelledby="sell-sale-type" className="flex gap-3">
          {(['fixed', 'auction'] as SaleType[]).map(saleType => (
            <button
              key={saleType}
              type="button"
              role="radio"
              aria-checked={fields.saleType === saleType}
              onClick={() => change({ saleType }, ['price', 'startingBid', 'increment', 'duration'])}
              className={choice(fields.saleType === saleType)}
            >
              {t(saleType === 'fixed' ? 'addListing.fixedPrice' : 'addListing.auction')}
            </button>
          ))}
        </div>
      </div>

      {fields.saleType === 'fixed' ? (
        <TextField
          id={fieldId('price')}
          onBlur={() => touch('price')}
          label={t('addListing.priceJod')}
          value={fields.price}
          onChange={event => change({ price: event.target.value }, ['price'])}
          inputMode="decimal"
          placeholder="0.00"
          autoComplete="off"
          ltr
          error={errorOf('price')}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <TextField
            id={fieldId('startingBid')}
            onBlur={() => touch('startingBid')}
            label={t('addListing.startingBidJod')}
            value={fields.startingBid}
            onChange={event => change({ startingBid: event.target.value }, ['startingBid'])}
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            ltr
            error={errorOf('startingBid')}
          />
          <TextField
            id={fieldId('increment')}
            onBlur={() => touch('increment')}
            label={t('addListing.minIncrementJod')}
            value={fields.increment}
            onChange={event => change({ increment: event.target.value }, ['increment'])}
            inputMode="decimal"
            placeholder="1.00"
            autoComplete="off"
            ltr
            error={errorOf('increment')}
          />
          <div className="flex flex-col gap-2">
            <p className={label} id={fieldId('duration')} tabIndex={-1}>
              {t('addListing.auctionDuration')}
            </p>
            <div role="group" aria-labelledby={fieldId('duration')} className="flex gap-2">
              {DURATIONS.map(duration => (
                <Chip
                  key={duration}
                  label={t(`addListing.duration${duration}d`)}
                  selected={fields.duration === duration}
                  onClick={() => change({ duration }, ['duration'])}
                />
              ))}
            </div>
            {errorOf('duration') && <p className="font-sans-bold text-xs text-brand-danger-text">{errorOf('duration')}</p>}
          </div>
        </div>
      )}

      {sendError && (
        <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
          {sendError}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2">
        <Button
          type="submit"
          label={t('addListing.submit')}
          loading={createListing.isPending}
          disabled={!ready}
          aria-describedby={missingLine ? 'sell-missing' : undefined}
          size="lg"
          className="w-full"
        />
        {missingLine && (
          <p id="sell-missing" className="text-center font-sans-medium text-xs text-brand-warmgray">
            {missingLine}
          </p>
        )}
      </div>
    </form>
  );
}
