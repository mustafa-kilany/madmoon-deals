// The app's frontend/src/features/offers/screens/ChatsScreen.tsx (PLAN.md W5.2, DESIGN.md §6.12) on two
// addresses: /ar/chats (the list) and /ar/chats/<id> (a conversation).
//
// * Phone: the list page (with the tab bar), then the conversation page (filling the screen, no tab bar).
// * Computer: both at once, the list at the start and the conversation beside it; with none chosen, the
//   conversation side says to choose one.
// * Live: the account socket's "chat" event refreshes the list and the open conversation (api/live.ts,
//   the app's applyAccountEvent); the polls are the safety net, slow while the socket is up.
// * A conversation that isn't in the list (a blocked person's, or an old link) says it can't be found.
// Signed in only (routes/account-only.tsx).
import { useTranslation } from 'react-i18next';
import { EmptyState } from '~/components/EmptyState';
import { Icon } from '~/components/icons/Icon';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Text } from '~/components/ui/Text';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { ChatList } from './components/ChatList';
import { Conversation } from './components/Conversation';
import { useChatPollMs, useChatThreads } from './hooks';

export function ChatsPage({ chatId }: { chatId?: string }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const pollMs = useChatPollMs();
  const { data: threads = [], isPending, isError, refetch } = useChatThreads({ pollMs });
  const thread = chatId ? threads.find(candidate => candidate.id === chatId) : undefined;
  const open = !!chatId;

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-4rem)]">
      {/* The page's h1. On a phone inside a conversation, the conversation's own header shows instead. */}
      <div className={open ? 'sr-only lg:not-sr-only' : undefined}>
        <PageHeader title={t('chats.title')} back={false} border />
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 lg:gap-6 lg:px-8 lg:pb-6">
        {/* The list: the whole page on a phone until a conversation is open; the start column on a computer. */}
        <div className={`min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-5 lg:flex lg:w-96 lg:flex-none lg:px-0 lg:pt-2 ${open ? 'hidden' : 'flex'}`}>
          {isPending ? (
            <StatusView status="loading" />
          ) : isError ? (
            <StatusView status="error" onRetry={() => void refetch()} />
          ) : threads.length === 0 ? (
            <EmptyState icon="Chat" title={t('chats.emptyTitle')} body={t('chats.emptyBody')} />
          ) : (
            <ChatList threads={threads} activeId={chatId} />
          )}
        </div>

        {/* The conversation: its own page on a phone (the full screen); beside the list on a computer. */}
        <div
          className={`h-dvh min-h-0 min-w-0 flex-1 flex-col bg-brand-lightgray lg:mt-2 lg:flex lg:h-auto lg:rounded-2xl lg:border lg:border-brand-border ${
            open ? 'flex' : 'hidden'
          }`}
        >
          {!open ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <Icon name="Chat" size={48} className="text-brand-warmgray/50" />
              <Text className="font-sans-bold text-sm text-brand-warmgray">{t('web.chats.choose')}</Text>
            </div>
          ) : thread ? (
            <Conversation key={thread.id} thread={thread} pollMs={pollMs} />
          ) : isPending ? (
            <StatusView status="loading" />
          ) : isError ? (
            <StatusView status="error" onRetry={() => void refetch()} />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center" data-testid="chat-gone">
              <Text className="font-sans-bold text-sm text-brand-warmgray">{t('web.chats.gone')}</Text>
              <Button className="px-8 lg:hidden" label={t('web.chats.all')} to={urls.chats(lang)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
