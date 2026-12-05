// The thin bar across the top while the next page is on its way (DESIGN.md §2, §8): 2 px of the app's
// green, growing across, shown only after 150 ms so quick moves don't flash.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from 'react-router';

const SHOW_AFTER_MS = 150;

export function LoadingBar() {
  const { t } = useTranslation();
  const loading = useNavigation().state !== 'idle';
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setShown(true), SHOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [loading]);
  if (!loading || !shown) return null;
  return (
    <div role="progressbar" aria-label={t('web.loading')} className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden">
      <div className="frame-loading h-full bg-brand-primary" />
    </div>
  );
}
