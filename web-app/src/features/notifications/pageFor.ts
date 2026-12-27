// Which page a notification opens (PLAN.md W7.1): the app's frontend/src/services/push/routeForPush.ts,
// on the website's addresses. The server's { type, id } is the same for a push and an inbox item
// (backend/src/modules/notifications/notify.ts). One difference: an order opens its own page here
// (the app opens the list of orders).
import type { InboxItem } from '@app/services/notifications/dto';
import type { Lang } from '~/i18n';
import { urls } from '~/lib/urls';

export function pageForNotification(lang: Lang, item: Pick<InboxItem, 'type' | 'refId'>): string | null {
  const id = item.refId ?? '';
  switch (item.type) {
    case 'chat':
    case 'offer':
      return id ? urls.chat(lang, id) : urls.chats(lang);
    case 'outbid':
    case 'auction_won':
    case 'listing': // the seller's own: hidden, or back on sale
      return id ? urls.listing(lang, id) : null;
    case 'order':
      return id ? urls.order(lang, id) : urls.orders(lang);
    case 'sale':
      return urls.sales(lang); // its id is an order, a listing taken down or a person, so the list
    case 'support':
      return urls.support(lang);
    default:
      return null; // 'delivery' is a courier's, and couriers use the app (W-D6); unknown kinds open nothing
  }
}
