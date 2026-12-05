// The top bar's account button (DESIGN.md §3.3): the person's picture, or the Profile icon for a
// guest. It opens the same side menu as Home's menu button on a phone; no second menu.
import { useTranslation } from 'react-i18next';
import { iconSize } from '@app/theme/spacing';
import { useSessionStore } from '~/stores/session';
import { useUiStore } from '~/stores/ui';
import { Icon } from '../icons/Icon';

export function AccountButton() {
  const { t } = useTranslation();
  const openMenu = useUiStore(s => s.openMenu);
  const isOpen = useUiStore(s => s.isMenuOpen);
  const avatarUrl = useSessionStore(s => s.user?.avatarUrl);
  return (
    <button
      type="button"
      onClick={openMenu}
      aria-label={t('web.frame.account')}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      className="flex size-11 items-center justify-center rounded-full text-brand-warmgray hover:bg-brand-lightgray"
    >
      <span className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-brand-border bg-brand-muted">
        {avatarUrl ? <img src={avatarUrl} alt="" width={36} height={36} className="size-full object-cover" /> : <Icon name="Profile" size={iconSize.list} />}
      </span>
    </button>
  );
}
