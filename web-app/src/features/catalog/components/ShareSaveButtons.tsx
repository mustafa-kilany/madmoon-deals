// Share and Save on a listing, as the app's ProductScreen: round buttons floating over the photo on a
// phone, and the same two beside the title on a computer (DESIGN.md §6.6). Share opens the browser's
// share sheet where there is one (phones); otherwise it copies the link, with a toast. The text is the
// app's product.shareText. Save as a guest shows the app's "sign in to save" toast (useToggleFavorite).
import { useTranslation } from 'react-i18next';
import { formatJOD } from '@app/lib/money';
import { Icon } from '~/components/icons/Icon';
import { useIsFavorite, useToggleFavorite } from '~/features/favorites/hooks';
import { useWordsLang } from '~/hooks/useLang';
import { toast } from '~/stores/toast';

type ShareSaveButtonsProps = {
  id: string;
  title: string;
  priceFils: number;
  /** floating: over the photo (phone); plain: beside the title (computer). */
  variant: 'floating' | 'plain';
};

export function ShareSaveButtons({ id, title, priceFils, variant }: ShareSaveButtonsProps) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const saved = useIsFavorite(id);
  const toggleFavorite = useToggleFavorite();

  const share = async () => {
    const text = t('product.shareText', { title, price: formatJOD(priceFils, lang) });
    const url = window.location.href;
    if (typeof navigator.share === 'function') {
      // Closing the share sheet without sharing rejects: nothing to say about it.
      await navigator.share({ title, text, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success(t('web.listing.linkCopied'));
    } catch {
      toast.error(t('web.listing.copyFailed'));
    }
  };

  const round =
    variant === 'floating'
      ? 'size-11 bg-brand-surface/80 shadow-sm hover:bg-brand-surface'
      : 'size-11 border border-brand-border bg-brand-surface hover:border-brand-primary';

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={() => void share()}
        aria-label={t('product.share')}
        className={`flex items-center justify-center rounded-full text-brand-espresso ${round}`}
      >
        <Icon name="Share" size={20} />
      </button>
      <button
        type="button"
        onClick={() => toggleFavorite(id)}
        aria-label={saved ? t('card.removeSaved') : t('card.save')}
        aria-pressed={saved}
        className={`flex items-center justify-center rounded-full ${
          saved ? `size-11 bg-brand-primary text-brand-on-primary shadow-sm` : `${round} text-brand-espresso`
        }`}
      >
        <Icon name="Heart" size={20} filled={saved} />
      </button>
    </div>
  );
}
