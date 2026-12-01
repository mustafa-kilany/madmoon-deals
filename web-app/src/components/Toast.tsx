// The app's frontend/src/components/Toast.tsx and store/toastStore.ts: the espresso pill with a round
// status icon, gone after about 2.6 s; a press closes it sooner. Above the bottom bar on a phone, at the
// bottom centre on a computer (DESIGN.md §3.4). Errors are announced at once (alert), the rest politely.
// Mounted once, in the language frame.
import { useToastStore, type ToastTone } from '~/stores/toast';
import { Icon, type IconName } from './icons/Icon';

const look: Record<ToastTone, { circle: string; icon: IconName; size: number }> = {
  success: { circle: 'bg-brand-success text-brand-on-primary', icon: 'Check', size: 16 },
  error: { circle: 'bg-brand-danger text-brand-on-primary', icon: 'X', size: 14 },
  info: { circle: 'bg-brand-secondary text-brand-espresso', icon: 'Heart', size: 14 },
};

export function Toast() {
  const toasts = useToastStore(s => s.toasts);
  const dismiss = useToastStore(s => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-6 lg:bottom-8">
      {toasts.map(toast => (
        <div key={toast.id} role={toast.tone === 'error' ? 'alert' : 'status'} className="pointer-events-auto w-full max-w-[340px]">
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="flex w-full items-center gap-3 rounded-2xl bg-brand-espresso px-4 py-3 text-start shadow-xl"
          >
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${look[toast.tone].circle}`}>
              <Icon name={look[toast.tone].icon} size={look[toast.tone].size} />
            </span>
            <span className="flex-1 font-sans-bold text-sm text-brand-on-primary">{toast.message}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
