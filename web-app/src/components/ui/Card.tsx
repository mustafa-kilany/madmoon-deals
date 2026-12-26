// The app's frontend/src/components/ui/Card.tsx: white, rounded corners, a small shadow.
import type { HTMLAttributes } from 'react';

type CardProps = HTMLAttributes<HTMLElement> & { as?: 'div' | 'article' | 'section' | 'aside' | 'li' };

export function Card({ as: Tag = 'div', className = '', ...props }: CardProps) {
  return <Tag className={`rounded-2xl bg-brand-surface shadow-sm ${className}`} {...props} />;
}
