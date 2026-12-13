// The empty views of the app's Saved, Chats, Orders and Search screens (e.g.
// frontend/src/features/favorites/screens/SavedScreen.tsx): an icon in a soft circle, a title, a line,
// and a button back to something useful.
import type { IconName } from './icons/Icon';
import { Icon } from './icons/Icon';
import { Button } from './ui/Button';

type EmptyStateProps = {
  icon: IconName;
  title: string;
  body?: string;
  /** The button: a page to go to (`to`) or something to do (`onClick`). */
  action?: { label: string; to?: string; onClick?: () => void };
};

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-secondary/20 text-brand-primary-text">
        <Icon name={icon} size={32} />
      </span>
      <div className="flex flex-col items-center">
        <h2 className="font-heading-black text-lg text-brand-espresso">{title}</h2>
        {body && <p className="mt-1 font-sans-medium text-sm text-brand-warmgray">{body}</p>}
      </div>
      {action && <Button className="px-8" label={action.label} to={action.to} onClick={action.onClick} />}
    </div>
  );
}
