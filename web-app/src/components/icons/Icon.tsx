// The app's line icons (frontend/src/components/icons/index.tsx): 24 × 24, stroke 2.5, round ends.
// On the web the colour is the text colour around it (currentColor): set it with a text-brand-* class.
//
//   <Icon name="Home" size={iconSize.nav} className="text-brand-primary-text" />
//
// Unlike the app, the chevrons turn round by themselves in Arabic: name them as they point in English
// (ChevronLeft = back, ChevronRight = onwards), never by language.
import type { IconName } from '@app/components/icons/names';
import { paths } from './paths';

export type { IconName } from '@app/components/icons/names';

const directional = new Set<IconName>(['ChevronLeft', 'ChevronRight']);

type IconProps = {
  name: IconName;
  /** 16 inline · 20 lists · 24 bars (theme/spacing iconSize). */
  size?: number;
  /** Solid fill in the same colour: saved hearts, rating stars. */
  filled?: boolean;
  /** Only when the icon is all there is (no words beside it): what it means. */
  label?: string;
  className?: string;
};

export function Icon({ name, size = 24, filled = false, label, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      data-icon={name}
      className={`shrink-0 ${directional.has(name) ? 'rtl:-scale-x-100' : ''} ${className}`}
    >
      {paths[name]}
    </svg>
  );
}
