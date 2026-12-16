// The computer's way to Chats (the owner, 2026-12-16: not in the top bar): a round button in the bottom
// corner on the end side, over the page, with the unread count on it, as messaging sites place theirs.
// From 1024 px only: a phone keeps Chats in the bottom bar, as the app does. Not on the chats pages
// themselves (it would sit on the message field and the list already shows each chat's count), nor
// for a courier (W7.4: every page is "use the app").
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { useIsCourier } from '~/features/courier/courier';
import { useUnreadChats } from '~/features/offers/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon } from '../icons/Icon';
import { UnreadBadge } from '../UnreadBadge';

export function ChatButton() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const unread = useUnreadChats();
  const courier = useIsCourier();
  const { pathname } = useLocation();
  const chats = urls.chats(lang);
  if (courier || pathname === chats || pathname.startsWith(`${chats}/`)) return null;
  return (
    <Link
      to={chats}
      data-testid="chat-button"
      className="fixed bottom-6 end-6 z-30 hidden size-14 items-center justify-center rounded-full bg-brand-primary-text text-brand-on-primary shadow-lg shadow-brand-espresso/25 transition hover:brightness-95 active:scale-95 lg:flex"
    >
      <Icon name="Chat" size={26} />
      <span className="sr-only">{t('tabs.chats')}</span>
      {/* The count rides the button's top corner, ringed so it reads against the green. */}
      <span className="absolute -end-1 -top-1 rounded-full ring-2 ring-brand-surface empty:hidden">
        <UnreadBadge count={unread} />
      </span>
    </Link>
  );
}
