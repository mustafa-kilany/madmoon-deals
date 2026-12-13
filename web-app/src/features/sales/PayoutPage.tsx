// The payout bank account: the app's frontend/src/features/orders/screens/PayoutAccountScreen.tsx in a
// browser (PLAN.md W6.3, DESIGN.md §6.17, SECURITY_PLAN S3.7). Where Madmoon Deals sends the money after a
// delivery. The account holder and the IBAN (left to right, in groups of four as typed, checked by the
// app's lib/iban.ts before anything is sent); a change asks for the password, or for an emailed code on
// Google and Apple accounts; payouts then wait 24 hours. Only the last 4 characters ever come back.
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isJordanIban, maskedIban, normalizeIban } from '@app/lib/iban';
import { ApiError, errorMessageKey } from '~/api/client';
import { PageHeader } from '~/components/PageHeader';
import { StatusView } from '~/components/StatusView';
import { Button } from '~/components/ui/Button';
import { Ltr } from '~/components/ui/Ltr';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { toast } from '~/stores/toast';
import { ibanGroups, usePayoutAccount, useSavePayoutAccount, useSendPayoutCode } from './hooks';

/** A valid Jordanian IBAN's shape, in groups of four (the app's example). */
const IBAN_EXAMPLE = 'JO94 CBJO 0010 0000 0000 0131 0003 02';

export function PayoutPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { data, isPending, isError, refetch } = usePayoutAccount();
  const save = useSavePayoutAccount();
  const sendCode = useSendPayoutCode();
  const [editing, setEditing] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [iban, setIban] = useState('');
  const [secret, setSecret] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [ibanLeft, setIbanLeft] = useState(false);

  // No account yet: straight to the form.
  const formOpen = editing || (!!data && !data.account);

  const usesCode = data?.confirmWith === 'code';
  const normalized = normalizeIban(iban);
  const ibanOk = isJordanIban(normalized);
  const nameOk = holderName.trim().length >= 3;
  const ready = ibanOk && nameOk && (usesCode ? /^\d{6}$/.test(secret) : secret.length > 0);
  // The IBAN's message once it's complete or the field is left, so it doesn't nag while typing.
  const showIbanError = iban.length > 0 && !ibanOk && (ibanLeft || normalized.length >= 30);

  const onSave = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || save.isPending) return;
    save.mutate(
      { holderName: holderName.trim(), iban: normalized, ...(usesCode ? { code: secret } : { password: secret }) },
      {
        onSuccess: () => {
          setEditing(false);
          setHolderName('');
          setIban('');
          setSecret('');
          setCodeSent(false);
          setIbanLeft(false);
          toast.success(t('payout.saved'));
        },
        onError: error => {
          const wrongPassword = error instanceof ApiError && error.code === 'INVALID_CREDENTIALS';
          toast.error(wrongPassword ? t('payout.wrongPassword') : t(errorMessageKey(error)));
          setSecret('');
        },
      },
    );
  };

  const heldUntil = data?.account?.heldUntil;

  return (
    <div className="flex flex-1 flex-col bg-brand-surface lg:bg-transparent">
      <PageHeader title={t('payout.title')} border />
      <div className="mx-auto flex w-full max-w-7xl flex-col px-5 py-5 lg:px-8">
        <div className="flex w-full max-w-xl flex-col gap-5">
          {isPending ? (
            <StatusView status="loading" />
          ) : isError ? (
            <StatusView status="error" onRetry={() => void refetch()} />
          ) : (
            <>
              <p className="text-sm text-brand-warmgray">{t('payout.why')}</p>

              {data.account && (
                <div className="flex flex-col gap-1 rounded-xl border border-brand-border bg-brand-surface p-4" data-testid="payout-current">
                  <p className="font-sans-bold text-brand-espresso">
                    <bdi>{data.account.holderName}</bdi>
                  </p>
                  <Ltr data-testid="payout-iban" className="text-sm text-brand-espresso">
                    {maskedIban(data.account.ibanLast4)}
                  </Ltr>
                  {heldUntil && (
                    <p data-testid="payout-held" className="pt-2 text-xs text-brand-danger-text">
                      {t('payout.held', { date: new Date(heldUntil).toLocaleString(lang === 'ar' ? 'ar-JO' : 'en-GB') })}
                    </p>
                  )}
                </div>
              )}

              {!formOpen ? (
                <Button variant="secondary" label={t('payout.change')} onClick={() => setEditing(true)} />
              ) : (
                <form noValidate onSubmit={onSave} className="flex flex-col gap-4">
                  {data.account && <p className="text-sm text-brand-danger-text">{t('payout.changeWarning')}</p>}
                  <TextField
                    label={t('payout.holder')}
                    value={holderName}
                    onChange={event => setHolderName(event.target.value)}
                    maxLength={100}
                    autoComplete="name"
                    autoDirection
                  />
                  <TextField
                    label={t('payout.iban')}
                    placeholder={IBAN_EXAMPLE}
                    value={iban}
                    onChange={event => setIban(ibanGroups(event.target.value))}
                    onBlur={() => setIbanLeft(true)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={37}
                    ltr
                    error={showIbanError ? t('payout.ibanInvalid') : undefined}
                  />
                  {usesCode ? (
                    <>
                      <Button
                        variant="secondary"
                        label={t(codeSent ? 'payout.codeSent' : 'payout.sendCode')}
                        loading={sendCode.isPending}
                        onClick={() =>
                          sendCode.mutate(undefined, {
                            onSuccess: () => setCodeSent(true),
                            onError: error => toast.error(t(errorMessageKey(error))),
                          })
                        }
                      />
                      <TextField
                        label={t('payout.code')}
                        value={secret}
                        onChange={event => setSecret(event.target.value.replace(/\D/g, ''))}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        ltr
                      />
                    </>
                  ) : (
                    <TextField
                      label={t('payout.password')}
                      value={secret}
                      onChange={event => setSecret(event.target.value)}
                      type="password"
                      autoComplete="current-password"
                    />
                  )}
                  <Button type="submit" size="lg" label={t('payout.save')} disabled={!ready} loading={save.isPending} />
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
