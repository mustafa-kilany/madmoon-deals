// The app's frontend/src/features/notifications/NotificationsScreen.tsx (PLAN.md W7.1, DESIGN.md §6.18):
// every notification the account was sent, newest first, in the page's language. Opening the page reads
// them all (the bell's dot goes); each one opens the page its push would (pageFor.ts). Signed in only:
// routes/account-only.tsx is around it.
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formatDate } from '@app/lib/dates';
import type { InboxItem } from '@app/services/notifications/dto';
import { EmptyState } from '~/components/EmptyState';
import { Icon, type IconName } from '~/components/icons/Icon';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { useWordsLang } from '~/hooks/useLang';
import { markInboxRead, useInbox } from './hooks';
import { pageForNotification } from './pageFor';

/** The icon for each kind (DESIGN.md §6.18); the bell for anything else. */
const icons: Record<string, IconName> = {
  chat: 'Chat',
  offer: 'Tag',
  outbid: 'Gavel',
  auction_won: 'Gavel',
  listing: 'Tag',
  order: 'Box',
  sale: 'Tag',
  support: 'Mail',
};

export function NotificationsPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useInbox();
  const { mutate } = useMutation({
    mutationFn: markInboxRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const unread = data?.unreadCount ?? 0;
  useEffect(() => {
    if (unread) mutate();
  }, [unread, mutate]);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title={t('notifications.title')} border />
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl flex-1 flex-col px-5 py-5 lg:px-8">
        {isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : isPending ? (
          <StatusView status="loading" />
        ) : data.items.length === 0 ? (
          <EmptyState icon="Bell" title={t('notifications.title')} body={t('notifications.empty')} />
        ) : (
          <ul className="flex w-full max-w-3xl flex-col gap-2" data-testid="notifications">
            {data.items.map(item => (
              <li key={item.id}>
                <Row item={item} to={pageForNotification(lang, item)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Row({ item, to }: { item: InboxItem; to: string | null }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-secondary/20 text-brand-primary-text">
        <Icon name={icons[item.type] ?? 'Bell'} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-sans-bold text-sm text-brand-espresso">
          {!item.read && <span className="sr-only">{t('notifications.new')}: </span>}
          {item.title}
        </span>
        <span className="text-sm leading-relaxed text-brand-espresso">{item.body}</span>
        <span className="text-xs text-brand-warmgray">{formatDate(item.createdAt, lang)}</span>
      </span>
      <span
        data-testid={item.read ? undefined : 'notification-unread'}
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-brand-primary'}`}
      />
    </>
  );
  const className = 'flex gap-3 rounded-xl bg-brand-surface p-4 text-start';
  return to ? (
    <Link to={to} data-testid={`notification-${item.id}`} className={`${className} hover:bg-brand-lightgray`}>
      {body}
    </Link>
  ) : (
    <div data-testid={`notification-${item.id}`} className={className}>
      {body}
    </div>
  );
}
