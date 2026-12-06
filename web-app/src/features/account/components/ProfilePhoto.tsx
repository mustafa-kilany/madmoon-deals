// The top of the app's ProfileScreen: the round picture with the green camera button, and the name under
// it. On the web the camera button opens the browser's file chooser; the photo is checked for type and
// size first (to help the person; the server checks the bytes, S4) and uploads as soon as it is chosen.
import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import { errorMessageKey } from '~/api/client';
import { Icon } from '~/components/icons/Icon';
import { Spinner } from '~/components/ui/Spinner';
import { toast } from '~/stores/toast';
import { useChangeAvatar } from '../hooks';

/** docs/API.md POST /me/avatar: JPEG or PNG up to 10 MB. */
export const AVATAR_TYPES = ['image/jpeg', 'image/png'];
export const AVATAR_MAX_BYTES = 10 * 1024 * 1024;

export function ProfilePhoto({ user }: { user: User }) {
  const { t } = useTranslation();
  const changeAvatar = useChangeAvatar();
  const input = useRef<HTMLInputElement>(null);
  // A picture that doesn't load (the address gone, no connection) shows the Profile icon instead.
  const [failed, setFailed] = useState<string | null>(null);

  const onChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const photo = event.target.files?.[0];
    event.target.value = ''; // the same file can be chosen again
    if (!photo) return;
    if (!AVATAR_TYPES.includes(photo.type) || photo.size > AVATAR_MAX_BYTES) {
      toast.info(t('web.account.photoTooBig'));
      return;
    }
    changeAvatar.mutate(photo, { onError: error => toast.info(t(errorMessageKey(error))) });
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <div className="flex size-24 items-center justify-center overflow-hidden rounded-full border-4 border-brand-surface bg-brand-muted shadow-md">
          {user.avatarUrl && failed !== user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="size-full object-cover" onError={() => setFailed(user.avatarUrl)} />
          ) : (
            <Icon name="Profile" size={40} className="text-brand-warmgray" />
          )}
        </div>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={changeAvatar.isPending}
          aria-busy={changeAvatar.isPending || undefined}
          aria-label={t('profile.changePhoto')}
          className="absolute -bottom-1 -end-1 flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-brand-surface bg-brand-primary shadow-md hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:cursor-wait"
        >
          {changeAvatar.isPending ? <Spinner tone="onPrimary" /> : <Icon name="Camera" size={16} className="text-brand-on-primary" />}
        </button>
        <input ref={input} type="file" accept={AVATAR_TYPES.join(',')} onChange={onChosen} className="hidden" tabIndex={-1} aria-hidden />
      </div>
      <p dir="auto" className="font-heading-black text-2xl text-brand-espresso">
        {user.name}
      </p>
    </div>
  );
}
