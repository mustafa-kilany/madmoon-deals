// The catalog's answers as they travel (docs/API.md → Catalog) and their converters to app types.
// No client and no React Native here: the customer website uses these same converters
// (web-app/PLAN.md W-D17), so a listing is the same `Item` on both.

import type { IconName } from '@/components/icons/names';
import type {
  Auction,
  Category,
  CertificateCheck,
  DeviceProof,
  Item,
  ListingPage,
  ListingQuery,
  TestCertificate,
} from '@/lib/types';
import { jod } from '@/lib/money';

export type CategoryDto = Omit<Category, 'image' | 'icon'> & {
  imageUrl: string;
  icon: string;
};
type TestCertificateDto = Omit<TestCertificate, 'image' | 'testedAt'> & {
  imageUrl: string;
  testedAt: string;
};
/** Auction end time and test date are ISO-8601 strings on the wire. */
export type ItemDto = Omit<
  Item,
  'auction' | 'testCertificate' | 'deviceProof'
> & {
  auction?: Omit<Auction, 'endsAt'> & { endsAt: string };
  testCertificate?: TestCertificateDto;
  deviceProof?: Omit<DeviceProof, 'checkedAt'> & { checkedAt: string };
};
export type CertificateCheckDto = Omit<CertificateCheck, 'testedAt'> & {
  testedAt?: string;
};

export type ListingPageDto = Omit<ListingPage, 'items'> & { items: ItemDto[] };

/** ListingQuery → GET /listings query string (docs/API.md). Prices go as fils. */
export function listingParams(
  { q, category, format, refurbished, filters: f, sort, ids }: ListingQuery,
  cursor?: string | null,
): string {
  const params: [string, string][] = [];
  const add = (key: string, value: string | undefined | false) => {
    if (value) params.push([key, value]);
  };
  if (ids) {
    add('ids', ids.join(','));
  } else {
    add('q', q?.trim());
    add('category', f.category || category);
    add('format', format !== 'all' && format);
    add('refurbished', refurbished && 'true');
    add('types', f.types.join(','));
    add('brands', f.brands.join(','));
    add('conditions', f.conditions.join(','));
    add('cities', f.locations.join(','));
    add('minPrice', f.min && String(jod(Number(f.min))));
    add('maxPrice', f.max && String(jod(Number(f.max))));
    add('verifiedOnly', f.verifiedOnly && 'true');
    add('endingSoon', f.endingSoon && 'true');
    add('sort', sort);
    add('cursor', cursor ?? undefined);
  }
  return params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

export const toCategory = ({
  imageUrl,
  icon,
  ...rest
}: CategoryDto): Category => ({
  ...rest,
  image: { uri: imageUrl },
  icon: icon as IconName,
});

export const toItem = ({
  auction,
  testCertificate,
  deviceProof,
  ...rest
}: ItemDto): Item => ({
  ...rest,
  auction: auction && { ...auction, endsAt: Date.parse(auction.endsAt) },
  deviceProof: deviceProof && {
    ...deviceProof,
    checkedAt: Date.parse(deviceProof.checkedAt),
  },
  testCertificate: testCertificate && {
    image: { uri: testCertificate.imageUrl },
    shopName: testCertificate.shopName,
    testedAt: Date.parse(testCertificate.testedAt),
    specs: testCertificate.specs,
  },
});

export const toListingPage = (page: ListingPageDto): ListingPage => ({
  ...page,
  items: page.items.map(toItem),
});

export const toCertificateCheck = ({
  testedAt,
  ...check
}: CertificateCheckDto): CertificateCheck => ({
  ...check,
  testedAt: testedAt === undefined ? undefined : Date.parse(testedAt),
});
