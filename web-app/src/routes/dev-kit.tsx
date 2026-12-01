import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { useState, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { data, Link, useLoaderData } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { iconNames } from '@app/components/icons/names';
import type { Category, City, Condition, Item } from '@app/lib/types';
import { queryKeys } from '~/api/queryClient';
import { BackButton } from '~/components/BackButton';
import { CategoryTile } from '~/components/CategoryTile';
import { CityPicker } from '~/components/CityPicker';
import { ConditionTag } from '~/components/ConditionTag';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { EmptyState } from '~/components/EmptyState';
import { Icon } from '~/components/icons/Icon';
import { ItemRail } from '~/components/ItemRail';
import { MadmoonLogo, MadmoonMark } from '~/components/MadmoonLogo';
import { PageHeader } from '~/components/PageHeader';
import { Price } from '~/components/Price';
import { ProductGrid } from '~/components/ProductGrid';
import { ReadMoreText } from '~/components/ReadMoreText';
import { ReconnectingBanner } from '~/components/ReconnectingBanner';
import { SearchablePicker } from '~/components/SearchablePicker';
import { StatusView } from '~/components/StatusView';
import { TimeLeft } from '~/components/TimeLeft';
import { Toast } from '~/components/Toast';
import { Badge, type BadgeTone } from '~/components/ui/Badge';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { Chip } from '~/components/ui/Chip';
import { Ltr } from '~/components/ui/Ltr';
import { Select } from '~/components/ui/Select';
import { Sheet } from '~/components/ui/Sheet';
import { Spinner } from '~/components/ui/Spinner';
import { Heading, Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { UnreadBadge } from '~/components/UnreadBadge';
import { dirOf, i18nFor, isLang, type Lang } from '~/i18n';
import { toast } from '~/stores/toast';

// The kit page (PLAN.md W2.8): every piece of W2.6 and W2.7 in every state, in one language at a time
// (/dev/kit/ar, /dev/kit/en), each next to the app's own screen from figma-prototype/screenshots.
// Development only: routes.ts registers it only on the development server, so a built site answers
// 404 (e2e/kit.spec.ts checks both), and the loader refuses in a build anyway.

// Typed by hand: `react-router typegen` runs as a build would, so it leaves this page out (routes.ts).
export const loader = ({ params }: { params: { lang?: string } }) => {
  if (import.meta.env.PROD) throw data(null, { status: 404 });
  const lang: Lang = isLang(params.lang) ? params.lang : 'ar';
  // The app's screenshots, beside the repository on this PC; the development server serves them at
  // /@fs/… (vite.config.ts allows the folder). Elsewhere (CI) the page says they aren't there.
  const SHOTS = resolve(process.cwd(), '../../figma-prototype/screenshots');
  const shots = existsSync(SHOTS) ? `/@fs/${SHOTS.replace(/\\/g, '/')}` : null;
  return { lang, shots };
};

export const meta = () => [{ title: 'Kit' }, { name: 'robots', content: 'noindex' }];

export default function DevKit() {
  const loaderData = useLoaderData<typeof loader>();
  const { lang } = loaderData;
  return (
    <I18nextProvider i18n={i18nFor(lang)}>
      <div dir={dirOf(lang)} lang={lang} className="min-h-screen bg-brand-lightgray">
        <Kit lang={lang} shots={loaderData.shots} />
        <Toast />
      </div>
    </I18nextProvider>
  );
}

// ——— Sample data: what the API would send ———

const photo = (id: string) => `https://images.unsplash.com/${id}?w=400&h=400&fit=crop`;
const hour = 3_600_000;
// Fixed when the page is made (the same on the server and in the browser for the first render).
const madeAt = Date.now();

function sampleItems(): Item[] {
  const base = {
    category: 'mobiles',
    seller: { ar: 'سامي', en: 'Sami' },
    sellerId: 'u2',
    description: '',
    status: 'active',
    type: 'phone',
    location: { id: 'jubeiha', name: { ar: 'الجبيهة', en: 'Jubeiha' }, governorate: { ar: 'العاصمة', en: 'Capital' } },
  } as const;
  const make = (id: string, extra: Partial<Item>): Item => ({ ...base, id, title: { ar: id, en: id }, priceFils: 100_000, imageUrl: photo('photo-1628866971124-5d506bf12915'), condition: 'excellent', verified: false, saleType: 'fixed', ...extra }) as Item;
  return [
    make('fixed', { title: { ar: 'آيفون ١٤ برو، ٢٥٦ جيجا', en: 'iPhone 14 Pro, 256 GB' }, priceFils: 520_000 }),
    make('verified', { title: { ar: 'سامسونج جالكسي S23', en: 'Samsung Galaxy S23' }, verified: true, condition: 'new', priceFils: 610_500 }),
    make('refurbished', { title: { ar: 'سامسونج جالكسي تاب S8', en: 'Galaxy Tab S8' }, condition: 'refurbished_like_new', refurbished: { warrantyMonths: 12 }, priceFils: 210_000 }),
    make('inspected', { title: { ar: 'ماك بوك إير', en: 'MacBook Air' }, condition: 'refurbished_good', refurbished: { warrantyMonths: 0 }, priceFils: 450_000, imageUrl: photo('photo-1517336714731-489689fd1ca8') }),
    make('auction', { title: { ar: 'بلايستيشن ٥', en: 'PlayStation 5' }, saleType: 'auction', auction: { endsAt: madeAt + 44 * 60_000, bidCount: 7 } as Item['auction'], priceFils: 260_000, imageUrl: photo('photo-1606813907291-d86efa9b94db') }),
    make('ended', { title: { ar: 'ساعة أبل', en: 'Apple Watch' }, saleType: 'auction', auction: { endsAt: madeAt - hour, bidCount: 12 } as Item['auction'], priceFils: 140_000 }),
    make('good', { title: { ar: 'كنبة ثلاثية', en: 'Three-seat sofa' }, condition: 'good', priceFils: 95_000, imageUrl: photo('photo-1555041469-a586c61ea9bc') }),
    make('loved', { title: { ar: 'دراجة هوائية', en: 'Bicycle' }, condition: 'loved', priceFils: 60_250 }),
  ];
}

const categories = (['Smartphone', 'Laptop', 'Car', 'Sofa', 'Shirt', 'Gamepad', 'Watch', 'Baby'] as const).map(
  (icon, i): Category => ({ id: `c${i}`, name: { ar: `فئة ${i + 1}`, en: `Category ${i + 1}` }, image: { uri: '' }, icon }) as unknown as Category,
);

const cities: City[] = [
  { id: 'amman', name: { ar: 'عمّان', en: 'Amman' }, governorate: { ar: 'العاصمة', en: 'Capital' }, lat: 31.95, lng: 35.91 },
  { id: 'jubeiha', name: { ar: 'الجبيهة', en: 'Jubeiha' }, governorate: { ar: 'العاصمة', en: 'Capital' }, lat: 32.02, lng: 35.87 },
  { id: 'irbid', name: { ar: 'إربد', en: 'Irbid' }, governorate: { ar: 'إربد', en: 'Irbid' }, lat: 32.55, lng: 35.85 },
  { id: 'salt', name: { ar: 'السلط', en: 'Salt' }, governorate: { ar: 'البلقاء', en: 'Balqa' }, lat: 32.04, lng: 35.73 },
];

const conditions: Condition[] = ['new', 'excellent', 'good', 'loved', 'refurbished_like_new', 'refurbished_excellent', 'refurbished_good'];
const brands = ['Apple', 'Samsung'];
const tones: BadgeTone[] = ['success', 'info', 'warning', 'danger', 'neutral'];
const longText = Array.from({ length: 14 }, (_, i) => `Line ${i + 1} of a long description, as a seller would write it.`).join('\n');

// ——— The page ———

function Section({ name, screen, shots, lang, children }: { name: string; screen?: string; shots: string | null; lang: Lang; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby={`kit-${name}`} className="border-b border-brand-border py-8">
      <h2 id={`kit-${name}`} className="mb-4 font-heading-black text-lg text-brand-espresso">
        {name}
      </h2>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
        {screen && (
          <figure className="w-48 shrink-0">
            {shots ? (
              <img src={`${shots}/${screen}-${lang}.png`} alt={`${t('web.kitInTheApp')} ${screen}`} loading="lazy" className="w-full rounded-2xl border border-brand-border" />
            ) : (
              <p className="font-sans-medium text-xs text-brand-warmgray">{t('web.kitNoShots')}</p>
            )}
            <figcaption className="mt-1 font-sans-bold text-xs text-brand-warmgray">
              {t('web.kitInTheApp')} <Ltr>{screen}</Ltr>
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-3">{children}</div>;

function Kit({ lang, shots }: { lang: Lang; shots: string | null }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  // The pickers' cities come from the cache, as from GET /cities.
  useState(() => client.setQueryData(queryKeys.cities, cities));
  const [items, setItems] = useState(sampleItems);
  const [chip, setChip] = useState(true);
  const [sort, setSort] = useState('recommended');
  const [brand, setBrand] = useState('');
  const [city, setCity] = useState('');
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [text, setText] = useState('iPhone');
  const other: Lang = lang === 'ar' ? 'en' : 'ar';
  const s = (name: string, screen?: string) => ({ name, screen, shots, lang });

  return (
    <main className="mx-auto w-full max-w-7xl px-5 pb-24 lg:px-8">
      <div className="flex items-center justify-between gap-3 py-6">
        <h1 className="font-heading-black text-xl text-brand-espresso">{t('web.kitTitle')}</h1>
        <Link to={`/dev/kit/${other}`} className="font-sans-semibold text-sm text-brand-primary hover:underline">
          {i18nFor(other).t('web.otherLanguage')}
        </Link>
      </div>

      <Section {...s('Icon', '02-sidebar')}>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8 lg:grid-cols-12">
          {iconNames.map(name => (
            <div key={name} className="flex flex-col items-center gap-1 rounded-xl bg-brand-surface p-2" title={name}>
              <Icon name={name} />
              <span className="w-full truncate text-center font-sans-medium text-[10px] text-brand-warmgray">{name}</span>
            </div>
          ))}
        </div>
        <Row>
          <Icon name="Heart" filled className="text-brand-danger" />
          <Icon name="ChevronLeft" className="text-brand-primary" />
          <Icon name="ChevronRight" className="text-brand-primary" />
          <Icon name="Bell" size={16} />
          <Icon name="Bell" size={20} />
          <Icon name="Bell" size={24} />
        </Row>
      </Section>

      <Section {...s('MadmoonLogo', '14-auth')}>
        <Row>
          <MadmoonMark size={36} />
          <MadmoonMark />
          <MadmoonLogo />
        </Row>
      </Section>

      <Section {...s('Text, Heading, Ltr, Price, TimeLeft', '05-auctions')}>
        <Heading level={3} className="text-xl">
          {t('common.appName')}
        </Heading>
        <Text>{t('saved.emptyBody')}</Text>
        <Text className="font-sans-bold text-sm text-brand-warmgray">{t('card.currentBid')}</Text>
        <Row>
          <Price fils={520_000} className="text-lg" />
          <Price fils={780_500} className="text-3xl text-brand-primary" unitClassName="text-sm" />
          <Ltr className="font-heading-black text-2xl">{'4829'}</Ltr>
        </Row>
        <Row>
          <TimeLeft endsAt={madeAt + 44 * 60_000 + 54_000} className="font-sans-bold text-sm text-brand-secondary" />
          <TimeLeft endsAt={madeAt + 3 * hour} suffix={false} className="font-sans-bold text-sm" />
          <TimeLeft endsAt={madeAt + 50 * hour} className="font-sans-bold text-sm" />
          <TimeLeft endsAt={madeAt - hour} className="font-sans-bold text-sm text-brand-warmgray" />
        </Row>
      </Section>

      <Section {...s('Spinner, StatusView')}>
        <Row>
          <Spinner />
          <Spinner size="large" />
          <span className="rounded-xl bg-brand-primary p-2">
            <Spinner tone="onPrimary" />
          </span>
        </Row>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <StatusView status="loading" />
          </Card>
          <Card>
            <StatusView status="error" onRetry={() => toast.info(t('common.retry'))} />
          </Card>
        </div>
      </Section>

      <Section {...s('Button', '15-email-auth')}>
        <Row>
          <Button label={t('card.buyNow')} icon="CreditCard" size="lg" />
          <Button label={t('card.bidNow')} icon="Gavel" />
          <Button label={t('card.save')} icon="Heart" variant="secondary" size="sm" />
          <Button label={t('common.cancel')} variant="danger" />
        </Row>
        <Row>
          <Button label={t('card.buyNow')} loading />
          <Button label={t('card.buyNow')} variant="secondary" loading />
          <Button label={t('card.buyNow')} disabled />
          <Button label={t('web.goHome')} to={`/${lang}`} variant="secondary" />
        </Row>
      </Section>

      <Section {...s('TextField', '18-add-listing')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('card.save')} hint={t('picker.typeYourOwn')} showCount maxLength={80} value={text} onChange={e => setText(e.target.value)} />
          <TextField label={t('card.buyNow')} error={t('common.loadError')} defaultValue="x" />
          <TextField label={t('card.currentBid')} ltr inputMode="decimal" defaultValue="520" />
          <TextField variant="muted" placeholder={t('picker.search')} aria-label={t('picker.search')} leading={<Icon name="Search" size={18} />} />
          <TextField variant="form" label={t('common.appName')} placeholder={t('common.appName')} />
          <TextField multiline rows={3} label={t('common.readMore')} defaultValue={longText.slice(0, 120)} />
        </div>
      </Section>

      <Section {...s('Select, SearchablePicker, CityPicker', '17-profile')}>
        <div className="grid gap-4 sm:grid-cols-3">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <Select
              key={size}
              size={size}
              label={t('picker.search')}
              value={sort}
              onChange={setSort}
              options={[
                { value: 'recommended', label: t('card.buyNow') },
                { value: 'price_asc', label: t('card.currentBid') },
              ]}
            />
          ))}
          <Select label={t('picker.search')} value="a" onChange={() => {}} options={[{ value: 'a', label: t('card.buyNow') }]} disabled />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SearchablePicker label={t('picker.search')} placeholder={t('picker.none')} value={brand} onChange={setBrand} options={['Apple', 'Samsung', 'Sony', 'Xiaomi', 'هواوي']} />
          <CityPicker label={t('location.choose')} value={city} onChange={setCity} />
        </div>
      </Section>

      <Section {...s('Chip, Badge, ConditionTag', '09-filter-sheet')}>
        <Row>
          <Chip label={brands[0]!} selected={chip} onClick={() => setChip(v => !v)} />
          <Chip label={brands[1]!} selected={!chip} onClick={() => setChip(v => !v)} />
          <Chip label={t('card.verified')} leading={<Icon name="BadgeCheck" size={16} />} onClick={() => {}} />
        </Row>
        <Row>
          {tones.map(tone => (
            <Badge key={tone} label={tone} tone={tone} dot={tone === 'danger'} />
          ))}
        </Row>
        <Row>
          {conditions.map(condition => (
            <ConditionTag key={condition} condition={condition} />
          ))}
          <ConditionTag condition="excellent" size="md" />
        </Row>
      </Section>

      <Section {...s('Card, ReadMoreText', '10-product')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <ReadMoreText text={longText} className="font-sans-regular text-sm text-brand-espresso" />
          </Card>
          <Card className="p-5">
            <ReadMoreText text={t('saved.emptyBody')} className="font-sans-regular text-sm text-brand-espresso" />
          </Card>
        </div>
      </Section>

      <Section {...s('ProductCard, ProductGrid', '08-category')}>
        <div data-testid="kit-grid">
          <ProductGrid items={items} hasMore={items.length < 16} onLoadMore={() => setItems(list => [...list, ...sampleItems().map(item => ({ ...item, id: `${item.id}-2` }))])} />
        </div>
      </Section>

      <Section {...s('ItemRail, CategoryTile', '01-home')}>
        <ItemRail items={items} />
        <ItemRail items={items} size="sm" />
        <div className="grid grid-cols-4 gap-y-4 lg:grid-cols-8">
          {categories.map(category => (
            <CategoryTile key={category.id} category={category} />
          ))}
        </div>
      </Section>

      <Section {...s('EmptyState, Toast', '13-saved')}>
        <Card>
          <EmptyState icon="Heart" title={t('saved.emptyTitle')} body={t('saved.emptyBody')} action={{ label: t('saved.startBrowsing'), to: `/${lang}` }} />
        </Card>
        <Row>
          <Button label={t('favorites.saved')} size="sm" variant="secondary" onClick={() => toast.success(t('favorites.saved'))} />
          <Button label={t('favorites.removed')} size="sm" variant="secondary" onClick={() => toast.info(t('favorites.removed'))} />
          <Button label={t('common.loadError')} size="sm" variant="secondary" onClick={() => toast.error(t('common.loadError'))} />
        </Row>
      </Section>

      <Section {...s('Sheet, ConfirmDialog', '09-filter-sheet')}>
        <Row>
          <Button label={t('filters.moreOptions')} icon="Filter" variant="secondary" onClick={() => setSheet(true)} />
          <Button label={t('common.cancel')} variant="danger" onClick={() => setConfirm(true)} />
        </Row>
        <Sheet open={sheet} onClose={() => setSheet(false)} title={t('filters.moreOptions')} footer={<Button className="w-full" label={t('filters.showResults', { count: 24 })} onClick={() => setSheet(false)} />}>
          <Row>
            {conditions.map(condition => (
              <Chip key={condition} label={t(`condition.${condition}`)} onClick={() => {}} />
            ))}
          </Row>
        </Sheet>
        <ConfirmDialog
          open={confirm}
          question={t('common.cancel')}
          body={t('saved.emptyBody')}
          confirmLabel={t('common.cancel')}
          destructive
          onConfirm={() => setConfirm(false)}
          onCancel={() => setConfirm(false)}
        />
      </Section>

      <Section {...s('UnreadBadge, ReconnectingBanner', '20-chat')}>
        <Row>
          <UnreadBadge count={3} />
          <UnreadBadge count={120} />
          <UnreadBadge count={0} />
        </Row>
        <ReconnectingBanner message={t('chats.reconnecting')} />
      </Section>

      <Section {...s('BackButton, PageHeader', '10-product')}>
        <div className="overflow-hidden rounded-2xl border border-brand-border">
          <PageHeader title={t('home.saved')} border actions={<Button label={t('common.retry')} size="sm" variant="secondary" />} />
        </div>
        <div className="relative h-24 rounded-2xl bg-brand-espresso/60 p-3">
          <BackButton variant="floating" />
        </div>
      </Section>
    </main>
  );
}
