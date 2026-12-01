// The app's frontend/src/components/ui/Text.tsx: IBM Plex Sans Arabic Regular in espresso unless the
// classes name another family or colour. Heading: Cairo Black, a real h1/h2/h3 (the page sets the level).
import type { HTMLAttributes, ReactNode } from 'react';

const HAS_FAMILY = /(^|\s)font-(sans|heading)-/;
const HAS_COLOR = /(^|\s)text-brand-/;

export const textClasses = (className = '') =>
  `${HAS_FAMILY.test(className) ? '' : 'font-sans-regular'} ${HAS_COLOR.test(className) ? '' : 'text-brand-espresso'} ${className}`;

type TextProps = HTMLAttributes<HTMLElement> & {
  /** p by default; span inside other text or buttons. */
  as?: 'p' | 'span' | 'div' | 'strong' | 'label';
  children?: ReactNode;
};

export function Text({ as: Tag = 'p', className = '', ...props }: TextProps) {
  return <Tag className={textClasses(className)} {...props} />;
}

type HeadingProps = HTMLAttributes<HTMLHeadingElement> & { level: 1 | 2 | 3 };

export function Heading({ level, className = '', ...props }: HeadingProps) {
  const Tag = `h${level}` as const;
  return <Tag className={textClasses(`font-heading-black ${className}`)} {...props} />;
}
