// The app's frontend/src/components/BackButton.tsx: back one page in this tab's history, or home when
// the page was opened straight from a link (a shared listing). It points the reading way (the chevron
// turns round in Arabic by itself). "floating": the white circle over a photo.
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { Icon } from './icons/Icon';

type BackButtonProps = { onClick?: () => void; variant?: 'default' | 'floating' };

export function BackButton({ onClick, variant = 'default' }: BackButtonProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const lang = useWordsLang();
  // React Router counts this tab's pages in history.state.idx: 0 = the first page opened here.
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate(urls.home(lang)));
  return (
    <button
      type="button"
      onClick={onClick ?? (() => void back())}
      aria-label={t('common.back')}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full text-brand-espresso ${
        variant === 'floating' ? 'bg-brand-surface/80 shadow-sm hover:bg-brand-surface' : '-ms-2 hover:bg-brand-lightgray active:bg-brand-muted'
      }`}
    >
      <Icon name="ChevronLeft" size={iconSize.nav} />
    </button>
  );
}
