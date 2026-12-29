// The app's frontend/src/components/Price.tsx: the amount in Cairo Black, read left to right, then
// the unit, smaller ("780 JOD" / "780 د.أ").
import { currencyLabel, formatAmount } from '@app/lib/money';
import { useWordsLang } from '~/hooks/useLang';
import { Ltr } from './ui/Ltr';
import { Text } from './ui/Text';

type PriceProps = {
  fils: number;
  /** Size and colour of the whole price (text-lg text-brand-primary-text, …). */
  className?: string;
  /** Size of the unit (text-xs, text-[10px], …). */
  unitClassName?: string;
  as?: 'p' | 'span';
};

export function Price({ fils, className = '', unitClassName = 'text-xs', as = 'p' }: PriceProps) {
  const lang = useWordsLang();
  return (
    <Text as={as} className={`font-heading-black ${className}`}>
      <Ltr>{formatAmount(fils)}</Ltr> <span className={unitClassName}>{currencyLabel(lang)}</span>
    </Text>
  );
}
