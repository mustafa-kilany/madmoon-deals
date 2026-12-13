// The app's ProfileScreen verification card: Verified (green), or "Become Verified" with the button to the
// ID verification page (W7.3; "coming soon" until then).
import { useTranslation } from 'react-i18next';
import { Icon } from '~/components/icons/Icon';
import { Button } from '~/components/ui/Button';
import { useLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';

export function VerificationCard({ verified }: { verified: boolean }) {
  const { t } = useTranslation();
  const lang = useLang();
  if (verified) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-brand-success bg-brand-success-soft p-4">
        <Icon name="BadgeCheck" size={28} className="text-brand-primary-text" />
        <div className="flex-1">
          <p className="font-sans-bold text-base text-brand-espresso">{t('profile.verifiedTitle')}</p>
          <p className="font-sans-bold text-xs text-brand-warmgray">{t('profile.verifiedBody')}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-brand-secondary bg-brand-secondary/15 p-4">
      <div className="flex items-center gap-3">
        <Icon name="IdCard" size={28} className="text-brand-primary-text" />
        <div className="flex-1">
          <p className="font-sans-bold text-base text-brand-espresso">{t('profile.becomeVerified')}</p>
          <p className="font-sans-bold text-xs text-brand-warmgray">{t('profile.becomeVerifiedBody')}</p>
        </div>
      </div>
      <Button size="sm" label={t('profile.addIdVerify')} to={urls.idVerification(lang)} />
    </div>
  );
}
