// The app's frontend/src/features/auth/screens/ProfileScreen.tsx (PLAN.md W4.4, DESIGN.md §6.10): the
// picture, the name, the verification card, then the name and city, the saved card, my listings, blocked
// people, the bank account, a copy of my data, the terms and privacy, log out and delete account. On a
// computer, a centred column (max-w-2xl).
//
// Inside routes/account-only.tsx: a guest never gets here (sent to sign-in first), so the person is known.
// First, as in the app: the auctions won and waiting for payment (W3.5's WonAuctions; nothing when none).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { errorMessageKey } from '~/api/client';
import { ConfirmDialog } from '~/components/ConfirmDialog';
import { PageHeader } from '~/components/PageHeader';
import { Button } from '~/components/ui/Button';
import { useLang } from '~/hooks/useLang';
import { WonAuctions } from '~/features/auctions/WonAuctions';
import { useLogOut } from '~/hooks/useLogOut';
import { urls } from '~/lib/urls';
import { useUser } from '~/stores/session';
import { toast } from '~/stores/toast';
import { BlockedPeople } from './components/BlockedPeople';
import { MyListings } from './components/MyListings';
import { NameAndCity } from './components/NameAndCity';
import { PaymentCard } from './components/PaymentCard';
import { ProfilePhoto } from './components/ProfilePhoto';
import { VerificationCard } from './components/VerificationCard';
import { useDeleteAccount, useExportMyData } from './hooks';

const linkClasses =
  'inline-flex min-h-11 items-center rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';

export function AccountPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const user = useUser();
  const logOut = useLogOut();
  const [loggingOut, setLoggingOut] = useState(false);
  const exportData = useExportMyData();
  const deleteAccount = useDeleteAccount();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const onError = (error: unknown) => toast.info(t(errorMessageKey(error)));

  if (!user) return null;

  return (
    <div className="mx-auto w-full lg:max-w-2xl">
      <PageHeader title={t('screens.profile')} border />
      <div className="flex flex-col gap-6 px-5 pb-10 pt-5 lg:px-8">
        <WonAuctions />
        <ProfilePhoto user={user} />
        <VerificationCard verified={user.verified} />
        <NameAndCity user={user} />
        <PaymentCard user={user} />
        <MyListings />
        <BlockedPeople />

        <div className="flex flex-col gap-3">
          <Button variant="secondary" label={t('payout.title')} to={urls.payout(lang)} />
          <Button
            variant="secondary"
            label={t('profile.exportData')}
            loading={exportData.isPending}
            onClick={() => exportData.mutate(undefined, { onSuccess: () => toast.success(t('web.account.dataDownloaded')), onError })}
          />
          <Button
            variant="secondary"
            label={t('profile.logOut')}
            loading={loggingOut}
            onClick={() => {
              setLoggingOut(true);
              void logOut(lang);
            }}
          />
        </div>

        <nav aria-label={t('legal.updateTitle')} className="flex flex-wrap items-center justify-center gap-x-4">
          <Link to={urls.legal(lang, 'terms')} className={linkClasses}>
            {t('legal.terms')}
          </Link>
          <Link to={urls.legal(lang, 'privacy')} className={linkClasses}>
            {t('legal.privacy')}
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => {
            setDeleteError(undefined);
            setConfirmingDelete(true);
          }}
          className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl font-sans-bold text-sm text-brand-danger-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          {t('profile.deleteAccount')}
        </button>
        {deleteError && (
          <p role="alert" className="-mt-4 text-center font-sans-bold text-sm text-brand-danger-text">
            {deleteError}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        question={t('profile.deleteConfirmTitle')}
        body={t('profile.deleteConfirmBody')}
        confirmLabel={t('profile.deleteConfirm')}
        destructive
        loading={deleteAccount.isPending}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() =>
          deleteAccount.mutate(undefined, {
            // OPEN_ORDERS (orders still in escrow): the app's message stays under the button, and so does the account.
            onError: error => {
              setConfirmingDelete(false);
              setDeleteError(t(errorMessageKey(error)));
            },
          })
        }
      />
    </div>
  );
}
