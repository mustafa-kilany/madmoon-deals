// A list on the account page that couldn't load: the app's message and Try again, small, in its place (the
// rest of the page still works).
import { useTranslation } from 'react-i18next';

export function ListError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p className="font-sans-bold text-sm text-brand-warmgray">{t('common.loadError')}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
      >
        {t('common.retry')}
      </button>
    </div>
  );
}
