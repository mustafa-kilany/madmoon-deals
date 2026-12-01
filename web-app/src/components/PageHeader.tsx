// The header of the app's frontend/src/components/ui/Screen.tsx: on a phone, the white bar with the back
// button, the page's title (its h1) and its own buttons. On a computer (DESIGN.md §3.3) the top bar is
// above it, so it becomes a plain row at the top of the content: no second white bar.
import type { ReactNode } from 'react';
import { BackButton } from './BackButton';

type PageHeaderProps = {
  title: string;
  /** The back button (most pages); main pages like Chats have none. */
  back?: boolean;
  /** The page's own buttons, at the end. */
  actions?: ReactNode;
  /** The app's thin line under the bar. */
  border?: boolean;
};

export function PageHeader({ title, back = true, actions, border = false }: PageHeaderProps) {
  return (
    <header className={`bg-brand-surface lg:bg-transparent ${border ? 'border-b border-brand-border lg:border-0' : ''}`}>
      <div className="mx-auto flex min-h-14 w-full max-w-7xl items-center gap-3 px-5 pb-4 pt-[max(12px,env(safe-area-inset-top))] lg:px-8 lg:pb-2 lg:pt-6">
        {back && <BackButton />}
        <h1 className="flex-1 truncate font-heading-black text-xl text-brand-espresso">{title}</h1>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}
