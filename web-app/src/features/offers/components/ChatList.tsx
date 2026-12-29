// The conversations, as the app's ChatsScreen list: each with the item's photo, the other person, the
// time, the unread count, the item's title and the last message (bold while unread); newest first, as the
// API sends them. Each is a link to its conversation; the open one is marked (a computer shows both).
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ChatThread } from '@app/lib/types';
import { ListingPhoto } from '~/components/ListingPhoto';
import { UnreadBadge } from '~/components/UnreadBadge';
import { Ltr } from '~/components/ui/Ltr';
import { Text } from '~/components/ui/Text';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useNow } from '~/hooks/useNow';
import { urls } from '~/lib/urls';
import { bidTime } from '~/features/auctions/components/BidHistory';

export function ChatList({ threads, activeId }: { threads: ChatThread[]; activeId?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const now = useNow();
  return (
    <ul aria-label={t('chats.title')} data-testid="chat-list" className="flex flex-col gap-3">
      {threads.map(thread => {
        const active = thread.id === activeId;
        return (
          <li key={thread.id}>
            <Link
              to={urls.chat(lang, thread.id)}
              aria-current={active ? 'page' : undefined}
              data-testid={`chat-${thread.id}`}
              className={`flex items-center gap-4 rounded-2xl border bg-brand-surface p-4 shadow-sm hover:bg-brand-lightgray active:bg-brand-lightgray ${
                active ? 'border-brand-primary' : 'border-brand-border'
              }`}
            >
              <span className="size-14 shrink-0 overflow-hidden rounded-xl">
                <ListingPhoto src={thread.itemImageUrl} width={56} height={56} lazy />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center justify-between gap-2">
                  <Text as="span" dir="auto" className="truncate font-sans-bold text-base">
                    <bdi>{thread.otherPartyName}</bdi>
                  </Text>
                  <span className="flex shrink-0 items-center gap-2">
                    <Ltr className="text-[10px] text-brand-warmgray">{bidTime(thread.updatedAt, lang, now)}</Ltr>
                    <UnreadBadge count={thread.unreadCount} />
                  </span>
                </span>
                <Text as="span" dir="auto" className="truncate font-sans-medium text-xs text-brand-warmgray">
                  <bdi>{localized(thread.itemTitle)}</bdi>
                </Text>
                <Text
                  as="span"
                  dir="auto"
                  className={`mt-1 truncate text-xs ${thread.unreadCount > 0 ? 'font-sans-bold text-brand-espresso' : 'font-sans-medium text-brand-warmgray'}`}
                >
                  <bdi>{thread.lastMessage}</bdi>
                </Text>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
