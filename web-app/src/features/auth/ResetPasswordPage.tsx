// The app's frontend/src/features/auth/screens/ResetPasswordScreen.tsx (PLAN.md W4.1, DESIGN.md §6.9):
// the account's email → the server emails a 6-digit code → the code and a new password → signed in, then
// on to where the log-in page was going. The first step never says whether the email has an account: the
// API answers the same, and the app's words say "if … has an account". The log-in page passes the email
// it had and its `next` along (the router's state), as the app passes the email. Both steps are React Hook
// Form with validation.ts's schemas (the app's rules).
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { BackButton } from '~/components/BackButton';
import { Button } from '~/components/ui/Button';
import { Heading, Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { errorMessageKey } from '~/api/client';
import { toast } from '~/stores/toast';
import { AuthCard } from './components/AuthCard';
import { useForgotPassword, useLeaveAuth, useResetPassword } from './hooks';
import { apiErrorField, useFieldError } from './useFieldError';
import { forgotSchema, resetSchema, type ValidationKey } from './validation';

type Carried = { email?: unknown; next?: unknown } | null;

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const carried = useLocation().state as Carried;
  const next = typeof carried?.next === 'string' ? carried.next : undefined;
  const finish = useLeaveAuth(next);
  const forgot = useForgotPassword();
  const reset = useResetPassword(finish);
  const fieldError = useFieldError();

  const [step, setStep] = useState<'email' | 'code'>('email');
  const emailForm = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: typeof carried?.email === 'string' ? carried.email : '' },
  });
  const codeForm = useForm<{ code: string; password: string }>({ resolver: zodResolver(resetSchema), defaultValues: { code: '', password: '' } });
  const ids = { email: useId(), code: useId(), password: useId() };

  useEffect(() => {
    if (step === 'code') document.getElementById(ids.code)?.focus();
  }, [step, ids.code]);

  const address = useWatch({ control: emailForm.control, name: 'email' }).trim();
  const emailError = emailForm.formState.errors.email?.message as ValidationKey | undefined;
  const codeErrors = codeForm.formState.errors;
  const active = step === 'email' ? forgot : reset;
  const message = active.isError && !apiErrorField(active.error) ? t(errorMessageKey(active.error)) : undefined;

  const sendCode = () =>
    forgot.mutate(
      { email: address },
      {
        onSuccess: () => {
          setStep('code');
          toast.info(t('auth.resetCodeSent', { email: address }));
        },
      },
    );

  // A wrong field gets the focus (React Hook Form, through each TextField's ref).
  const submitEmail = emailForm.handleSubmit(() => {
    if (!forgot.isPending) sendCode();
  });

  const submitCode = codeForm.handleSubmit(({ code, password }) => {
    if (!reset.isPending) reset.mutate({ email: address, code: code.trim(), password });
  });

  const backToEmail = () => {
    setStep('email');
    // What was typed stays; the messages start over, as they did.
    codeForm.reset(codeForm.getValues());
    reset.reset();
  };

  return (
    <AuthCard
      align="top"
      headerBorder
      header={
        <>
          <BackButton onClick={step === 'code' ? backToEmail : undefined} />
          <Heading level={1} className="flex-1 text-xl">
            {t('auth.forgotPassword')}
          </Heading>
        </>
      }
    >
      {step === 'email' ? (
        <form noValidate onSubmit={event => void submitEmail(event)} className="flex flex-col gap-5">
          <Text className="font-sans-medium text-sm text-brand-warmgray">{t('auth.resetBody')}</Text>
          <Controller
            control={emailForm.control}
            name="email"
            render={({ field }) => (
              <TextField
                {...field}
                id={ids.email}
                variant="form"
                type="email"
                inputMode="email"
                placeholder={t('auth.email')}
                aria-label={t('auth.email')}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                ltr
                error={fieldError('email', emailError, forgot.error)}
              />
            )}
          />
          <Footer message={message}>
            <Button type="submit" size="lg" label={t('auth.sendCode')} loading={forgot.isPending} className="w-full" />
          </Footer>
        </form>
      ) : (
        <form noValidate onSubmit={event => void submitCode(event)} className="flex flex-col gap-5">
          <Text className="font-sans-medium text-sm text-brand-warmgray">{t('auth.otpSentTo', { email: address })}</Text>
          <Controller
            control={codeForm.control}
            name="code"
            render={({ field }) => (
              <TextField
                {...field}
                id={ids.code}
                variant="form"
                placeholder={t('auth.otpCode')}
                aria-label={t('auth.otpCode')}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                ltr
                error={fieldError('code', codeErrors.code?.message as ValidationKey | undefined, reset.error)}
              />
            )}
          />
          <Controller
            control={codeForm.control}
            name="password"
            render={({ field }) => (
              <TextField
                {...field}
                id={ids.password}
                variant="form"
                type="password"
                placeholder={t('auth.newPassword')}
                aria-label={t('auth.newPassword')}
                autoComplete="new-password"
                error={fieldError('password', codeErrors.password?.message as ValidationKey | undefined, reset.error)}
              />
            )}
          />
          <button
            type="button"
            onClick={sendCode}
            disabled={forgot.isPending}
            className="flex min-h-11 cursor-pointer items-center self-center rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline disabled:opacity-40"
          >
            {t('auth.resendOtp')}
          </button>
          <Footer message={message ?? (forgot.isError ? t(errorMessageKey(forgot.error)) : undefined)}>
            <Button type="submit" size="lg" label={t('auth.resetAndSignIn')} loading={reset.isPending} className="w-full" />
          </Footer>
        </form>
      )}
    </AuthCard>
  );
}

/** The app's bottom area: the error message above the button. */
function Footer({ message, children }: { message?: string; children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-col gap-3">
      {message && (
        <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
          {message}
        </p>
      )}
      {children}
    </div>
  );
}
