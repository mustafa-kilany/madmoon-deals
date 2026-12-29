// The notice when a late bid moves an open auction's end (PLAN.md W5.3, DESIGN.md §6.7): a bid in the
// last 45 seconds adds 45 seconds (the app's extensionNote), so everyone watching is told, with the new
// end on Jordan's clock. Read out politely (a status), like the price.
import { useTranslation } from 'react-i18next';
import { Icon } from '~/components/icons/Icon';
import { ltr } from '~/components/ui/Ltr';
import { useWordsLang } from '~/hooks/useLang';

/** 14:07:33 in Amman, 24 hours, Latin digits in both languages (as the bids' times). */
export const endTime = (ms: number, lang: 'ar' | 'en') =>
  new Date(ms).toLocaleTimeString(lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Amman',
  });

export function LateBidNotice({ endsAt }: { endsAt: number | undefined }) {
  const { t } = useTranslation();
  const lang = useWordsLang();
  if (endsAt === undefined) return null;
  return (
    <p
      role="status"
      data-testid="late-bid-notice"
      className="flex items-center gap-2 rounded-xl bg-brand-secondary/10 px-4 py-3 font-sans-bold text-sm text-brand-secondary"
    >
      <Icon name="Clock" size={18} />
      {t('web.bidding.extended', { time: ltr(endTime(endsAt, lang)) })}
    </p>
  );
}
