// The app's ProfileScreen "Blocked users": each person with Unblock, or "You haven't blocked anyone."
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '~/api/client';
import { Spinner } from '~/components/ui/Spinner';
import { toast } from '~/stores/toast';
import { useBlockedUsers, useUnblockUser } from '../hooks';
import { ListError } from './ListError';
import { SectionLabel } from './SectionLabel';

export function BlockedPeople() {
  const { t } = useTranslation();
  const { data: people, isPending, isError, refetch } = useBlockedUsers();
  const unblock = useUnblockUser();

  return (
    <section aria-labelledby="account-blocked">
      <SectionLabel id="account-blocked" icon="Shield" label={t('profile.blockedUsers')} />
      {isPending ? (
        <Spinner label={t('web.loading')} />
      ) : isError ? (
        <ListError onRetry={() => void refetch()} />
      ) : people.length === 0 ? (
        <p className="font-sans-bold text-sm text-brand-warmgray">{t('profile.noBlocked')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {people.map(person => (
            <li key={person.id} className="flex items-center justify-between gap-3 rounded-xl bg-brand-surface p-3 pe-1">
              <p dir="auto" className="font-sans-bold text-sm text-brand-espresso">
                {person.name}
              </p>
              <button
                type="button"
                onClick={() =>
                  unblock.mutate(person.id, {
                    onSuccess: () => toast.success(t('web.account.unblocked', { name: person.name })),
                    onError: error => toast.info(t(errorMessageKey(error))),
                  })
                }
                disabled={unblock.isPending}
                aria-label={t('web.account.unblockName', { name: person.name })}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 font-sans-bold text-xs text-brand-primary-text hover:bg-brand-lightgray focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:cursor-wait"
              >
                {t('profile.unblock')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
