// The header of the app's RefurbishedScreen (frontend/src/features/catalog/screens/RefurbishedScreen.tsx)
// with the top of its ListingBrowser: the back button, the store's title (the page's h1) and its tagline
// under it, then the type chips, in the white bar with the line under it. The kit's PageHeader has no
// tagline, so this follows its classes (DESIGN.md §3.3): on a computer the top bar is above it, so it
// becomes a plain row at the top of the content, with no second white bar.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackButton } from '~/components/BackButton';
import { Heading, Text } from '~/components/ui/Text';

export function RefurbishedHeader({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <header className="border-b border-brand-border bg-brand-surface lg:border-0 lg:bg-transparent">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:px-8 lg:pb-2 lg:pt-6">
        <div className="flex min-h-14 items-center gap-3">
          <BackButton />
          <div className="min-w-0 flex-1">
            <Heading level={1} className="text-xl leading-tight">
              {t('screens.refurbished')}
            </Heading>
            <Text className="mt-0.5 text-xs text-brand-warmgray">{t('refurbished.tagline')}</Text>
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
