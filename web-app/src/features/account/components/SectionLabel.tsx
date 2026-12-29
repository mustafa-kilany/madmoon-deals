// The app's ProfileScreen SectionLabel: a small green icon and the section's name. On the web it is the
// section's heading (h2), so the page reads as a list of sections.
import { Icon, type IconName } from '~/components/icons/Icon';

export function SectionLabel({ icon, label, id }: { icon: IconName; label: string; id?: string }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <Icon name={icon} size={16} className="text-brand-primary-text" />
      <h2 id={id} className="font-sans-bold text-sm text-brand-espresso">
        {label}
      </h2>
    </div>
  );
}
