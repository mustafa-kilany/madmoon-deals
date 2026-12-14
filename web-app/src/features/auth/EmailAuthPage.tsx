// The app's frontend/src/features/auth/screens/EmailAuthScreen.tsx (PLAN.md W4.1, DESIGN.md §6.9,
// `15-email-auth`): log in with email and password, or sign up: name, email and password → the emailed
// 6-digit code → the account. `?mode=signup|login` picks which; switching keeps the address in step.
// The checks are the app's (validation.ts's Zod schemas, on React Hook Form like the app); the server checks again, and its message shows above the
// button, or under the field it names. Signed in, the page goes on to `next` (hooks.ts).
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { IconName } from '@app/components/icons/names';
import { BackButton } from '~/components/BackButton';
import { Icon } from '~/components/icons/Icon';
import { MadmoonLogo } from '~/components/MadmoonLogo';
import { Button } from '~/components/ui/Button';
import { Heading, Text } from '~/components/ui/Text';
import { TextField } from '~/components/ui/TextField';
import { errorMessageKey } from '~/api/client';
import { useLang } from '~/hooks/useLang';
import { safeNext } from '~/lib/safeNext';
import { urls, type EmailMode } from '~/lib/urls';
import { toast } from '~/stores/toast';
import { AuthCard } from './components/AuthCard';
import { useLeaveAuth, useLogInWithEmail, useSendOtp, useSignUpWithEmail } from './hooks';
import { TermsNote } from './TermsNote';
import { apiErrorField, useFieldError } from './useFieldError';
import { codeSchema, logInSchema, signUpSchema, type CredentialValues, type ValidationKey } from './validation';

/** What an account on Madmoon Deals gets you (the app's footer). */
const TRUST = [
  { icon: 'Shield', label: 'product.buyerProtection' },
  { icon: 'Truck', label: 'product.delivery48h' },
  { icon: 'BadgeCheck', label: 'auth.verifiedSellers' },
] as const satisfies readonly { icon: IconName; label: string }[];

const CODE_EXAMPLE = '123456';

export function EmailAuthPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const nextParam = next && safeNext(next, lang) === next ? next : undefined;
  const mode: EmailMode = params.get('mode') === 'signup' ? 'signup' : 'login';
  const isSignUp = mode === 'signup';

  const finish = useLeaveAuth(next);
  const signUp = useSignUpWithEmail(finish);
  const logIn = useLogInWithEmail(finish);
  const sendOtp = useSendOtp();
  const fieldError = useFieldError();

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  // Messages show after the first press of the button, then change as the field is typed in (the app's).
  const credentials = useForm<CredentialValues>({
    resolver: zodResolver(isSignUp ? signUpSchema : logInSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const codeForm = useForm<{ code: string }>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });
  /** Back from the code step with a taken email: the email field gets the focus once it is there again. */
  const refocusEmail = useRef(false);

  const ids = { name: useId(), email: useId(), password: useId(), code: useId() };

  const errors = credentials.formState.errors;
  const local = (field: keyof CredentialValues) => errors[field]?.message as ValidationKey | undefined;
  const codeError = codeForm.formState.errors.code?.message as ValidationKey | undefined;
  const active = step === 'otp' ? signUp : isSignUp ? sendOtp : logIn;
  // A taken email comes back from the code step: shown under the email field, where it can be changed.
  const shownError = active.error ?? (step === 'credentials' && isSignUp ? signUp.error : null);
  const activeField = apiErrorField(shownError);

  useEffect(() => {
    if (step === 'otp') document.getElementById(ids.code)?.focus();
  }, [step, ids.code]);

  useEffect(() => {
    if (step !== 'credentials' || !refocusEmail.current) return;
    refocusEmail.current = false;
    document.getElementById(ids.email)?.focus();
  }, [step, ids.email]);

  const email = useWatch({ control: credentials.control, name: 'email' }).trim();

  const sendCode = (onSent?: () => void) =>
    sendOtp.mutate(
      { email },
      {
        onSuccess: () => {
          toast.info(t('auth.otpSentTo', { email }));
          onSent?.();
        },
      },
    );

  // A wrong field gets the focus (React Hook Form, through each TextField's ref).
  const submitCredentials = credentials.handleSubmit(values => {
    if (active.isPending) return;
    signUp.reset();
    if (isSignUp) sendCode(() => setStep('otp'));
    else logIn.mutate({ email, password: values.password });
  });

  const submitCode = (event: FormEvent) =>
    codeForm.handleSubmit(({ code }) => {
      if (signUp.isPending) return;
      const { name, password } = credentials.getValues();
      signUp.mutate(
        { name: name.trim(), email, password, code: code.trim() },
        {
          onError: error => {
            if (apiErrorField(error) !== 'email') return;
            setStep('credentials');
            codeForm.reset();
            refocusEmail.current = true;
          },
        },
      );
    })(event);

  const switchMode = () => {
    // The address and password stay; the messages and "pressed once" start over.
    credentials.reset(credentials.getValues());
    signUp.reset();
    logIn.reset();
    sendOtp.reset();
    void navigate(urls.email(lang, isSignUp ? 'login' : 'signup', nextParam), { replace: true });
  };

  const backToCredentials = () => {
    setStep('credentials');
    codeForm.reset();
    signUp.reset();
  };

  const title = step === 'otp' ? t('auth.enterOtp') : t(isSignUp ? 'auth.signUpTitle' : 'auth.logInTitle');
  const subtitle = step === 'otp' ? t('auth.otpSentTo', { email }) : t(isSignUp ? 'auth.signUpSubtitle' : 'auth.logInSubtitle');
  const message = shownError && !activeField ? t(errorMessageKey(shownError)) : undefined;

  return (
    <AuthCard
      header={<BackButton onClick={step === 'otp' ? backToCredentials : undefined} />}
      footer={
        <>
          {step === 'credentials' && (
            <button
              type="button"
              onClick={switchMode}
              className="flex min-h-11 cursor-pointer flex-wrap items-center justify-center gap-1 rounded-xl hover:underline"
            >
              <span className="font-sans-medium text-sm text-brand-warmgray">{t(isSignUp ? 'auth.haveAccountQuestion' : 'auth.noAccountQuestion')}</span>
              <span className="font-sans-bold text-sm text-brand-primary-text">{t(isSignUp ? 'auth.haveAccountAction' : 'auth.noAccountAction')}</span>
            </button>
          )}
          <ul className="flex">
            {TRUST.map(item => (
              <li key={item.icon} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand-success-soft text-brand-primary-text">
                  <Icon name={item.icon} size={18} />
                </span>
                <span className="text-center font-sans-bold text-[11px] text-brand-warmgray">{t(item.label)}</span>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <div className="flex flex-col items-center gap-2">
        <div className="mb-2">
          <MadmoonLogo size={64} />
        </div>
        <Heading level={1} className="text-center text-3xl">
          {title}
        </Heading>
        <Text className="text-center font-sans-medium text-sm leading-relaxed text-brand-warmgray">{subtitle}</Text>
      </div>

      {step === 'credentials' ? (
        <form noValidate onSubmit={event => void submitCredentials(event)} className="flex flex-col gap-4">
          {isSignUp && (
            <Controller
              control={credentials.control}
              name="name"
              render={({ field }) => (
                <TextField
                  {...field}
                  id={ids.name}
                  variant="form"
                  placeholder={t('auth.fullName')}
                  aria-label={t('auth.fullName')}
                  autoComplete="name"
                  leading={<Icon name="Profile" size={20} />}
                  error={fieldError('name', local('name'), shownError)}
                />
              )}
            />
          )}
          <Controller
            control={credentials.control}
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
                leading={<Icon name="Mail" size={20} />}
                error={fieldError('email', local('email'), shownError)}
              />
            )}
          />
          <Controller
            control={credentials.control}
            name="password"
            render={({ field }) => (
              <TextField
                {...field}
                id={ids.password}
                variant="form"
                type="password"
                placeholder={t('auth.password')}
                aria-label={t('auth.password')}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                leading={<Icon name="Lock" size={20} />}
                error={fieldError('password', local('password'), shownError)}
              />
            )}
          />

          {isSignUp ? (
            <div className="flex items-center gap-2 rounded-xl bg-brand-lightgray p-3">
              <Icon name="IdCard" size={20} className="text-brand-warmgray" />
              <Text className="flex-1 font-sans-bold text-xs text-brand-warmgray">{t('auth.emailUnverifiedNote')}</Text>
            </div>
          ) : (
            <Link
              to={urls.resetPassword(lang)}
              state={{ email, next: nextParam }}
              className="-mt-1 flex min-h-11 items-center self-end rounded-xl font-sans-bold text-sm text-brand-primary-text hover:underline"
            >
              {t('auth.forgotPassword')}
            </Link>
          )}

          <div className="mt-2 flex flex-col gap-3">
            {message && (
              <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
                {message}
              </p>
            )}
            <Button type="submit" size="lg" label={t(isSignUp ? 'auth.createAccount' : 'auth.logIn')} loading={active.isPending} className="w-full" />
            {isSignUp && <TermsNote />}
          </div>
        </form>
      ) : (
        <form noValidate onSubmit={event => void submitCode(event)} className="flex flex-col gap-2">
          <Controller
            control={codeForm.control}
            name="code"
            render={({ field }) => (
              <TextField
                {...field}
                id={ids.code}
                variant="form"
                placeholder={CODE_EXAMPLE}
                aria-label={t('auth.otpCode')}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                ltr
                error={fieldError('code', codeError, active.error)}
              />
            )}
          />
          <button
            type="button"
            onClick={() => sendCode()}
            disabled={sendOtp.isPending}
            className="flex min-h-11 cursor-pointer items-center self-center rounded-xl px-2 font-sans-bold text-sm text-brand-primary-text hover:underline disabled:opacity-40"
          >
            {t('auth.resendOtp')}
          </button>
          <div className="mt-2 flex flex-col gap-3">
            {(message || sendOtp.isError) && (
              <p role="alert" className="text-center font-sans-bold text-sm text-brand-danger-text">
                {message ?? t(errorMessageKey(sendOtp.error))}
              </p>
            )}
            <Button type="submit" size="lg" label={t('auth.verifyAndSignIn')} loading={signUp.isPending} className="w-full" />
          </div>
        </form>
      )}
    </AuthCard>
  );
}
