// What the brand promises on a certified refurbished listing: the app's RefurbishedGuarantee
// (frontend/src/features/catalog/screens/ProductScreen.tsx), the espresso box with three points.
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '~/components/icons/Icon';

export function RefurbishedGuarantee({ brand, warrantyMonths }: { brand?: string; warrantyMonths: number }) {
  const { t } = useTranslation();
  const points: [IconName, string][] = [
    ['Shield', warrantyMonths ? t('refurbished.warranty', { months: warrantyMonths }) : t('card.brandInspected')],
    ['Check', t('refurbished.fullyTested')],
    ['Box', t('refurbished.returns')],
  ];
  return (
    <section className="rounded-2xl bg-brand-espresso p-4">
      <div className="flex items-center gap-2">
        <Icon name="BadgeCheck" size={20} className="text-brand-on-primary" />
        <h2 className="flex-1 font-heading-black text-base text-brand-on-primary">{t('refurbished.certifiedBy', { brand: brand ?? '' })}</h2>
      </div>
      <ul className="mt-3 flex gap-2">
        {points.map(([icon, label]) => (
          <li key={icon} className="flex flex-1 flex-col gap-1.5 rounded-xl bg-brand-surface/10 p-2.5">
            {/* White, like the words: the dark green can't be seen on this dark box. */}
            <Icon name={icon} size={16} className="text-brand-on-primary" />
            <span className="font-sans-bold text-xs leading-tight text-brand-on-primary">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
