// The notification inbox as it travels (docs/API.md → Live Updates & Notifications) and its
// converter. No client and no React Native here: the customer website uses the same types and
// converter (web-app/PLAN.md W-D17).

import { fromIso } from '../api/wire';

export type InboxItem = {
  id: string;
  /** The push's data.type: which screen a tap opens (services/push/routeForPush). */
  type: string;
  refId: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
};

export type Inbox = { unreadCount: number; items: InboxItem[] };

export type InboxItemDto = Omit<InboxItem, 'createdAt'> & { createdAt: string };
export type InboxDto = { unreadCount: number; items: InboxItemDto[] };

export const toInbox = (inbox: InboxDto): Inbox => ({
  unreadCount: inbox.unreadCount,
  items: inbox.items.map(item => ({
    ...item,
    createdAt: fromIso(item.createdAt),
  })),
});
