// One conversation, as the app's ChatsScreen ActiveChatView (DESIGN.md §6.12): the header (back to the
// list on a phone, the item's photo, the other person, the item linked, and a menu with Report and Block),
// the reconnecting banner, the messages (mine at the end in green, theirs at the start in white, each
// offer as a card), and the message box at the bottom. It fills the screen: only the messages scroll,
// and the newest stays in sight as new ones arrive.
//
// * Read marks: up to the newest message, once it is on screen in a visible tab (the app: focused and
//   in the foreground), so the unread count clears here and on the Chats link.
// * The message box grows to a few lines. On a computer Enter sends and Shift+Enter starts a new line;
//   on a phone the Send button sends (Enter is a new line, as on a phone's keyboard).
// * Block asks first (the app's question), then the conversation goes and the list shows.
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { ChatMessage, ChatThread } from '@app/lib/types';
import { errorMessageKey } from '~/api/client';
import { useLiveAccountStatus } from '~/api/live';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { Icon } from '~/components/icons/Icon';
import { ListingPhoto } from '~/components/ListingPhoto';
import { ReconnectingBanner } from '~/components/ReconnectingBanner';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Ltr } from '~/components/ui/Ltr';
import { Sheet } from '~/components/ui/Sheet';
import { Text } from '~/components/ui/Text';
import { useLocalized, useWordsLang } from '~/hooks/useLang';
import { useNow } from '~/hooks/useNow';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { toast } from '~/stores/toast';
import { bidTime } from '~/features/auctions/components/BidHistory';
import { useBlockUser, useChatMessages, useMarkChatRead, useSendMessage } from '../hooks';
import { OfferCard } from './OfferCard';

/** The messages that carry an offer's buttons: the newest one about each offer. */
export function actionableMessages(messages: ChatMessage[]): Set<string> {
  const latest = new Map<string, string>();
  for (const message of messages) if (message.offer) latest.set(message.offer.id, message.id);
  return new Set(latest.values());
}

/** Whether this tab is in front: a hidden one marks nothing read. */
function useTabVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible');
  useEffect(() => {
    const changed = () => setVisible(document.visibilityState === 'visible');
    changed();
    document.addEventListener('visibilitychange', changed);
    return () => document.removeEventListener('visibilitychange', changed);
  }, []);
  return visible;
}

export function Conversation({ thread, pollMs }: { thread: ChatThread; pollMs: number | false }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const localized = useLocalized();
  const navigate = useNavigate();
  const user = useUser();
  const { data: messages = [], isPending, isError, refetch } = useChatMessages(thread.id, pollMs);
  const { reconnecting } = useLiveAccountStatus();
  const blockUser = useBlockUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // New messages arrive on their own: keep the newest in sight.
  const count = messages.length;
  useEffect(() => {
    const box = scroller.current;
    if (count && box) box.scrollTop = box.scrollHeight;
  }, [count, thread.id]);

  // Read up to the newest message, when there is something unread and this tab is in front.
  const visible = useTabVisible();
  const { mutate: markRead } = useMarkChatRead();
  const lastMessageId = messages[messages.length - 1]?.id;
  const markedUpTo = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!lastMessageId || !thread.unreadCount || !visible || markedUpTo.current === lastMessageId) return;
    markedUpTo.current = lastMessageId;
    markRead(
      { chatId: thread.id, messageId: lastMessageId },
      {
        onError: () => {
          markedUpTo.current = undefined; // the next change tries again
        },
      },
    );
  }, [lastMessageId, thread.id, thread.unreadCount, visible, markRead]);

  const actionable = useMemo(() => actionableMessages(messages), [messages]);

  const block = () =>
    blockUser.mutate(thread.otherPartyId, {
      onSuccess: () => {
        setConfirmBlock(false);
        toast.success(t('chats.blocked', { name: thread.otherPartyName }));
        void navigate(urls.chats(lang), { replace: true });
      },
      onError: error => toast.error(t(errorMessageKey(error))),
    });

  return (
    <section aria-labelledby="conversation-name" className="flex min-h-0 flex-1 flex-col" data-testid="conversation">
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-brand-border bg-brand-surface px-5 pb-3 pt-[max(12px,env(safe-area-inset-top))] lg:rounded-t-2xl lg:pt-3">
        <Link
          to={urls.chats(lang)}
          aria-label={t('common.back')}
          className="-ms-2 flex size-11 shrink-0 items-center justify-center rounded-full text-brand-espresso hover:bg-brand-lightgray lg:hidden"
        >
          <Icon name="ChevronLeft" size={24} />
        </Link>
        <Link to={urls.listing(lang, thread.itemId)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl" data-testid="conversation-item">
          <span className="size-9 shrink-0 overflow-hidden rounded-lg">
            <ListingPhoto src={thread.itemImageUrl} width={36} height={36} />
          </span>
          <span className="flex min-w-0 flex-col">
            <h2 id="conversation-name" dir="auto" className="truncate font-heading-black text-base text-brand-espresso">
              <bdi>{thread.otherPartyName}</bdi>
            </h2>
            <span dir="auto" className="truncate font-sans-regular text-xs text-brand-warmgray">
              <bdi>{localized(thread.itemTitle)}</bdi>
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={t('chats.options')}
          aria-haspopup="dialog"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand-espresso hover:bg-brand-lightgray"
        >
          <Icon name="More" size={22} />
        </button>
      </header>

      {reconnecting && <ReconnectingBanner message={t('chats.reconnecting')} />}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" data-testid="messages">
        {isPending ? (
          <StatusView status="loading" />
        ) : isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : (
          <ol aria-label={t('chats.title')} className="flex flex-col gap-4 p-5 pb-8">
            {messages.map(message => (
              <MessageItem key={message.id} message={message} myId={user?.id} showActions={actionable.has(message.id)} />
            ))}
          </ol>
        )}
      </div>

      <Composer chatId={thread.id} />

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={thread.otherPartyName}>
        <div className="flex flex-col gap-3">
          <Button variant="secondary" icon="Flag" label={t('chats.report')} to={urls.report(lang, { user: thread.otherPartyId })} />
          <Button
            variant="danger"
            label={t('chats.block')}
            onClick={() => {
              setMenuOpen(false);
              setConfirmBlock(true);
            }}
          />
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirmBlock}
        question={t('chats.blockTitle', { name: thread.otherPartyName })}
        body={t('chats.blockBody')}
        confirmLabel={t('chats.block')}
        destructive
        loading={blockUser.isPending}
        onConfirm={block}
        onCancel={() => setConfirmBlock(false)}
      />
    </section>
  );
}

function MessageItem({ message, myId, showActions }: { message: ChatMessage; myId: string | undefined; showActions: boolean }) {
  const lang = useWordsLang();
  const now = useNow();
  const isMe = message.senderId === myId;
  return (
    <li className={`flex flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`} data-testid="message" data-mine={isMe || undefined}>
      <div className={`max-w-[80%] rounded-2xl p-4 shadow-sm lg:max-w-[70%] ${isMe ? 'bg-brand-primary-text' : 'border border-brand-border bg-brand-surface'}`}>
        <Text dir="auto" className={`whitespace-pre-line break-words font-sans-medium text-sm ${isMe ? 'text-brand-on-primary' : 'text-brand-espresso'}`}>
          {message.text}
        </Text>
        {message.offer && <OfferCard offer={message.offer} myId={myId} showActions={showActions} />}
      </div>
      <Ltr className="px-2 text-[10px] text-brand-warmgray">{bidTime(message.createdAt, lang, now)}</Ltr>
    </li>
  );
}

/** Wide enough for a keyboard: Enter sends there (DESIGN.md §6.12). */
const onComputer = () => window.matchMedia('(min-width: 1024px)').matches;

function Composer({ chatId }: { chatId: string }) {
  const { t } = useTranslation();
  const sendMessage = useSendMessage();
  const [text, setText] = useState('');

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sendMessage.isPending) return;
    sendMessage.mutate(
      { chatId, text: trimmed },
      {
        onSuccess: () => setText(''),
        onError: error => toast.error(t(errorMessageKey(error))),
      },
    );
  };

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && onComputer()) send(event);
  };

  return (
    <form
      onSubmit={send}
      className="flex shrink-0 items-end gap-2 border-t border-brand-border bg-brand-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:rounded-b-2xl"
    >
      <textarea
        value={text}
        onChange={event => setText(event.target.value)}
        onKeyDown={keyDown}
        rows={1}
        dir="auto"
        aria-label={t('chats.typeMessage')}
        placeholder={t('chats.typeMessage')}
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-xl border-2 border-brand-border bg-brand-lightgray px-3 py-2.5 font-sans-bold text-sm text-brand-espresso outline-none placeholder:font-sans-regular placeholder:text-brand-warmgray focus:border-brand-primary"
      />
      <Button type="submit" size="sm" label={t('chats.send')} loading={sendMessage.isPending} disabled={!text.trim()} />
    </form>
  );
}
