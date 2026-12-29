// The app's frontend/src/features/favorites/screens/SavedScreen.tsx (PLAN.md W5.1, DESIGN.md §6.11): the
// header with the count, the saved listings in the order saved (gap-4, the app's), or the app's empty
// view with a button back to browsing. Reserved ones show their state on the card; sold ones are gone. Saved ids
// are kept in this browser for now (PLAN.md W-D18). Signed in only: routes/account-only.tsx is around it.
import { useTranslation } from 'react-i18next';
import { EmptyState } from '~/components/EmptyState';
import { PageHeader } from '~/components/PageHeader';
import { ProductGrid } from '~/components/ProductGrid';
import { StatusView } from '~/components/StatusView';
import { Ltr } from '~/components/ui/Ltr';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { useSavedItems } from './hooks';

export function SavedPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const { items, isPending, isError, refetch } = useSavedItems();
  const count = items.length;

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title={t('screens.saved')}
        border
        actions={
          count > 0 && (
            <Ltr aria-label={t('web.saved.count', { count })} className="font-sans-bold text-sm text-brand-warmgray">
              {count}
            </Ltr>
          )
        }
      />
      {/* The empty view and the spinner sit in the middle of the screen, as in the app. */}
      <div className="mx-auto flex min-h-[60vh] w-full max-w-7xl flex-1 flex-col px-5 py-5 lg:px-8">
        {isError ? (
          <StatusView status="error" onRetry={() => void refetch()} />
        ) : isPending ? (
          <StatusView status="loading" />
        ) : count === 0 ? (
          <EmptyState
            icon="Heart"
            title={t('saved.emptyTitle')}
            body={t('saved.emptyBody')}
            action={{ label: t('saved.startBrowsing'), to: urls.home(lang) }}
          />
        ) : (
          <ProductGrid items={items} gap="gap-4" />
        )}
      </div>
    </div>
  );
}
