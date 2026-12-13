// The app's frontend/src/features/support/SupportScreen.tsx (PLAN.md W7.2, DESIGN.md §6.19): the support
// email (a mailto: link) and the one conversation with the team, live (theirs at the start, mine at the
// end in green), the message box at the bottom. From an order (`?order=SA-123456`) the box starts with
// "About order …" and the order goes with the first message sent from here. It fills the screen: only the
// messages scroll, and the newest stays in sight. Enter sends on a computer, as in a chat (DESIGN.md §6.12).
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { SupportMessage } from '@app/services/support/dto';
import { errorMessageKey } from '~/api/client';
import { useLiveAccountStatus } from '~/api/live';
import { Icon } from '~/components/icons/Icon';
import { PageHeader } from '~/components/PageHeader';
import { ReconnectingBanner } from '~/components/ReconnectingBanner';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Ltr } from '~/components/ui/Ltr';
import { Text } from '~/components/ui/Text';
import { useWordsLang } from '~/hooks/useLang';
import { useNow } from '~/hooks/useNow';
import { toast } from '~/stores/toast';
import { bidTime } from '~/features/auctions/components/BidHistory';
import { orderFromQuery, useSendSupportMessage, useSupportChat } from './hooks';

export function SupportPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const orderId = orderFromQuery(params.get('order'));
  const { data, isPending, isError, refetch } = useSupportChat();
  const { reconnecting } = useLiveAccountStatus();
  const scroller = useRef<HTMLDivElement>(null);

  // New messages arrive on their own: keep the newest in sight.
  const count = data?.messages.length ?? 0;
  useEffect(() => {
    const box = scroller.current;
    if (count && box) box.scrollTop = box.scrollHeight;
  }, [count]);

  return (
    <div className="flex h-dvh flex-col lg:h-[calc(100dvh-4rem)]">
      <PageHeader title={t('support.title')} border />
      {reconnecting && <ReconnectingBanner message={t('chats.reconnecting')} />}
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col lg:px-8 lg:pb-6">
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col bg-brand-lightgray lg:mt-2 lg:rounded-2xl lg:border lg:border-brand-border">
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" data-testid="support-messages">
            <div className="flex flex-col gap-4 p-5 pb-8">
              <div className="flex flex-col gap-1 rounded-xl bg-brand-surface p-4">
                <Text className="text-sm leading-relaxed text-brand-espresso">{t('support.intro')}</Text>
                {data?.email && (
                  <a
                    href={`mailto:${data.email}`}
                    data-testid="support-email"
                    className="mt-1 flex min-h-11 items-center gap-2 self-start font-sans-bold text-sm text-brand-primary-text hover:underline"
                  >
                    <Icon name="Mail" size={18} />
                    <Ltr>{data.email}</Ltr>
                  </a>
                )}
              </div>
              {isPending ? (
                <StatusView status="loading" />
              ) : isError ? (
                <StatusView status="error" onRetry={() => void refetch()} />
              ) : (
                <ol aria-label={t('support.title')} className="flex flex-col gap-4">
                  {data.messages.map(message => (
                    <MessageItem key={message.id} message={message} />
                  ))}
                </ol>
              )}
            </div>
          </div>
          <Composer orderId={orderId} />
        </div>
      </div>
    </div>
  );
}

function MessageItem({ message }: { message: SupportMessage }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const now = useNow();
  const mine = !message.fromSupport;
  return (
    <li className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`} data-testid="support-message" data-mine={mine || undefined}>
      <div className={`max-w-[80%] rounded-2xl p-4 shadow-sm lg:max-w-[70%] ${mine ? 'bg-brand-primary-text' : 'border border-brand-border bg-brand-surface'}`}>
        <Text dir="auto" className={`whitespace-pre-line break-words font-sans-medium text-sm ${mine ? 'text-brand-on-primary' : 'text-brand-espresso'}`}>
          {message.text}
        </Text>
      </div>
      <span className="px-2 text-[10px] text-brand-warmgray">
        {message.fromSupport && `${t('support.team')} · `}
        <Ltr>{bidTime(message.createdAt, lang, now)}</Ltr>
      </span>
    </li>
  );
}

/** Wide enough for a keyboard: Enter sends there. */
const onComputer = () => window.matchMedia('(min-width: 1024px)').matches;

function Composer({ orderId }: { orderId?: string }) {
  const { t } = useTranslation();
  const send = useSendSupportMessage();
  const [text, setText] = useState(() => (orderId ? t('support.aboutOrder', { id: orderId }) : ''));
  // The order goes with the first message only; after that it's in the conversation.
  const [orderSent, setOrderSent] = useState(false);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || send.isPending) return;
    send.mutate(
      { text: trimmed, orderId: orderSent ? undefined : orderId },
      {
        onSuccess: () => {
          setText('');
          setOrderSent(true);
        },
        onError: error => toast.error(t(errorMessageKey(error))),
      },
    );
  };

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && onComputer()) submit(event);
  };

  return (
    <form
      onSubmit={submit}
      className="flex shrink-0 items-end gap-2 border-t border-brand-border bg-brand-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:rounded-b-2xl"
    >
      <textarea
        value={text}
        onChange={event => setText(event.target.value)}
        onKeyDown={keyDown}
        rows={1}
        dir="auto"
        maxLength={2000}
        aria-label={t('support.placeholder')}
        placeholder={t('support.placeholder')}
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-xl border-2 border-brand-border bg-brand-lightgray px-3 py-2.5 font-sans-bold text-sm text-brand-espresso outline-none placeholder:font-sans-regular placeholder:text-brand-warmgray focus:border-brand-primary"
      />
      <Button type="submit" size="sm" label={t('chats.send')} loading={send.isPending} disabled={!text.trim()} data-testid="support-send" />
    </form>
  );
}
