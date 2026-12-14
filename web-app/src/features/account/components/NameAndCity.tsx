// The name and the city. The city is the app's ProfileScreen part: the CityPicker, saved as soon as an
// area is chosen. The app has no name field on this screen yet; the website's plan asks for one (W4.4): one
// field and Save, with the server's rule (2 to 60 letters) checked again there (PATTERNS.md §7). React Hook
// Form with the sign-up's name rule (auth/validation.ts); the message shows on Save and stays until the next.
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import { ApiError, errorMessageKey } from '~/api/client';
import { CityPicker } from '~/components/CityPicker';
import { Button } from '~/components/ui/Button';
import { TextField } from '~/components/ui/TextField';
import { toast } from '~/stores/toast';
import { nameSchema, type ValidationKey } from '~/features/auth/validation';
import { useUpdateProfile } from '../hooks';
import { SectionLabel } from './SectionLabel';

export const NAME_MAX = 60;

export function NameAndCity({ user }: { user: User }) {
  const { t } = useTranslation();
  const saveName = useUpdateProfile();
  const saveCity = useUpdateProfile();
  const { control, handleSubmit, reset, setError, formState } = useForm<{ name: string }>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: user.name },
    reValidateMode: 'onSubmit',
  });
  const trimmed = useWatch({ control, name: 'name' }).trim();
  const error = formState.errors.name?.message as ValidationKey | undefined;

  const onSubmit = handleSubmit(({ name }) => {
    if (saveName.isPending) return;
    saveName.mutate(
      { name: name.trim() },
      {
        onSuccess: user => {
          reset({ name: user.name });
          toast.success(t('web.account.nameSaved'));
        },
        // A VALIDATION answer here can only be about the name: under the field. Anything else: a toast.
        onError: e =>
          e instanceof ApiError && e.code === 'VALIDATION' ? setError('name', { message: 'validation.nameRequired' }) : toast.info(t(errorMessageKey(e))),
      },
    );
  });

  return (
    <>
      <section aria-labelledby="account-name">
        <SectionLabel id="account-name" icon="Profile" label={t('auth.fullName')} />
        <form onSubmit={event => void onSubmit(event)} noValidate className="flex items-start gap-2">
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextField
                {...field}
                className="flex-1"
                aria-label={t('auth.fullName')}
                maxLength={NAME_MAX}
                autoComplete="name"
                error={error && t(error)}
              />
            )}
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
