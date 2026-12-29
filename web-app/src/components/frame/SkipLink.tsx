// "Skip to content" (DESIGN.md §2, §7): the very first thing on the page, hidden until the keyboard
// reaches it; it moves the focus to the page (<main id="main" tabIndex={-1}>, routes/lang.tsx).
import { useTranslation } from 'react-i18next';

export function SkipLink() {
  const { t } = useTranslation();
  return (
    <a
      href="#main"
      className="sr-only rounded-xl bg-brand-primary-text px-5 py-3 font-sans-bold text-brand-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60]"
    >
      {t('web.frame.skipToContent')}
    </a>
  );
}
