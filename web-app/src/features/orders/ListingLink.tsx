// The item's photo on an order or a sale opens its listing, until it is delivered: a sold listing is
// deleted (backend/src/modules/selling/listingEnd.ts), so then there is no page to open.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Order } from '@app/lib/types';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

type Props = { order: Order; children: ReactNode; tabIndex?: number; 'aria-hidden'?: boolean; 'aria-label'?: string };

const BOX = 'size-16 shrink-0 overflow-hidden rounded-xl';

export function ListingLink({ order, children, ...link }: Props) {
  const lang = useWordsLang();
  if (order.status === 'completed') return <span className={BOX}>{children}</span>;
  return (
    <Link to={urls.listing(lang, order.itemId)} className={BOX} {...link}>
      {children}
    </Link>
  );
}
