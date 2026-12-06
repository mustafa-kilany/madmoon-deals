// The name and the city. The city is the app's ProfileScreen part: the CityPicker, saved as soon as an
// area is chosen. The app has no name field on this screen yet; the website's plan asks for one (W4.4): one
// field and Save, with the server's rule (2 to 60 letters) checked again there (PATTERNS.md §7).
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import { ApiError, errorMessageKey } from '~/api/client';
import { CityPicker } from '~/components/CityPicker';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/TextField';
import { toast } from '~/stores/toast';
import { useUpdateProfile } from '../hooks';
import { SectionLabel } from './SectionLabel';

export const NAME_MAX = 60;

export function NameAndCity({ user }: { user: User }) {
  const { t } = useTranslation();
  const saveName = useUpdateProfile();
  const saveCity = useUpdateProfile();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState<string>();
  const trimmed = name.trim();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (saveName.isPending) return;
    if (trimmed.length < 2) {
      setError(t('validation.nameRequired'));
      return;
    }
    setError(undefined);
    saveName.mutate(
      { name: trimmed },
      {
        onSuccess: user => {
          setName(user.name);
          toast.success(t('web.account.nameSaved'));
        },
        // A VALIDATION answer here can only be about the name: under the field. Anything else: a toast.
        onError: e => (e instanceof ApiError && e.code === 'VALIDATION' ? setError(t('validation.nameRequired')) : toast.info(t(errorMessageKey(e)))),
      },
    );
  };

  return (
    <>
      <section aria-labelledby="account-name">
        <SectionLabel id="account-name" icon="Profile" label={t('auth.fullName')} />
        <form onSubmit={onSubmit} noValidate className="flex items-start gap-2">
          <TextField
            className="flex-1"
            aria-label={t('auth.fullName')}
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={NAME_MAX}
            autoComplete="name"
            error={error}
          />
          <Button type="submit" size="sm" className="px-5" label={t('profile.save')} loading={saveName.isPending} disabled={trimmed === user.name} />
        </form>
      </section>
      <section aria-labelledby="account-city">
        <SectionLabel id="account-city" icon="MapPin" label={t('profile.city')} />
        <CityPicker label={t('profile.city')} value={user.cityId} onChange={cityId => saveCity.mutate({ cityId }, { onError: e => toast.info(t(errorMessageKey(e))) })} />
      </section>
    </>
  );
}
