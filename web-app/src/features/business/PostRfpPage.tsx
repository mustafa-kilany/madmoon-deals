// Post a request for proposals (PLAN.md W10, the prototype's form): the title, category, deadline, budget
// (optional) and where to deliver; the short summary shown on the board and the details; the RFP document
// and its annexes; who can bid (any verified company, or only the ones invited by their national number).
// Beside it, how bidding works. Published, it goes to its own page.
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { errorMessageKey } from '~/api/client';
import { Button } from '~/components/ui/Button';
import { Card } from '~/components/ui/Card';
import { TextField } from '~/components/ui/TextField';
import { useWordsLang } from '~/hooks/useLang';
import { urls } from '~/lib/urls';
import { toast } from '~/stores/toast';
import { RFP_CATEGORIES, type BusinessFile } from './api';
import { FileUpload } from './components/FileUpload';
import { filsOf, fromJordanInput, jordanInput } from './format';
import { usePostRfp } from './hooks';
import { invitesOf, rfpSchema, type RfpValues } from './schemas';

/** Two weeks from now, at 17:00 in Jordan, as the browser's date-and-time field writes it. */
const defaultDeadline = () => `${jordanInput(Date.now() + 14 * 86_400_000).slice(0, 10)}T17:00`;

export function PostRfpPage() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const navigate = useNavigate();
  const post = usePostRfp();
  const [files, setFiles] = useState<BusinessFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [filesMissing, setFilesMissing] = useState(false);
  const form = useForm<RfpValues>({
    resolver: zodResolver(rfpSchema),
    defaultValues: { title: '', category: 'it', summary: '', details: '', budgetMin: '', budgetMax: '', deliveryPlace: '', closesAt: defaultDeadline(), openToAll: true, invites: '' },
  });
  const { errors } = form.formState;
  const error = (field: keyof RfpValues) => {
    const key = errors[field]?.message;
    return key ? t(key as 'web.business.errors.text') : undefined;
  };

  const publish = form.handleSubmit(values => {
    if (files.length === 0) {
      setFilesMissing(true);
      return;
    }
    post.mutate(
      {
        title: values.title.trim(),
        category: values.category,
        summary: values.summary.trim(),
        details: values.details.trim(),
        budgetMinFils: values.budgetMin.trim() ? filsOf(values.budgetMin) : undefined,
        budgetMaxFils: values.budgetMax.trim() ? filsOf(values.budgetMax) : undefined,
        deliveryPlace: values.deliveryPlace.trim(),
        closesAt: fromJordanInput(values.closesAt),
        openToAll: values.openToAll,
        invites: values.openToAll ? [] : (invitesOf(values.invites) ?? []),
        fileIds: files.map(f => f.id),
      },
      {
        onSuccess: rfp => {
          toast.success(t('web.business.post.published'));
          void navigate(urls.businessRfp(lang, rfp.id));
        },
      },
    );
  });

  return (
    <div className="grid grid-cols-12 items-start gap-6">
      <Card as="section" className="col-span-8 border border-brand-border p-8">
        <form noValidate onSubmit={publish} className="flex flex-col gap-5">
          <div>
            <h1 className="font-heading-black text-3xl text-brand-espresso">{t('web.business.post.title')}</h1>
            <p className="mt-1 text-sm text-brand-warmgray">{t('web.business.post.intro')}</p>
          </div>
          <TextField label={t('web.business.post.rfpTitle')} maxLength={120} autoDirection error={error('title')} {...form.register('title')} />
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-2">
              <span className="font-sans-bold text-sm text-brand-espresso">{t('web.business.post.category')}</span>
              <select
                {...form.register('category')}
                className="min-h-12 rounded-xl border-2 border-brand-border bg-brand-surface px-3 font-sans-bold text-sm text-brand-espresso focus:border-brand-primary"
              >
                {RFP_CATEGORIES.map(c => (
                  <option key={c} value={c}>
                    {t(`web.business.category.${c}`)}
                  </option>
                ))}
              </select>
            </label>
            <TextField label={t('web.business.post.closes')} type="datetime-local" ltr error={error('closesAt')} hint={t('web.business.post.closesHint')} {...form.register('closesAt')} />
            <TextField label={t('web.business.post.budgetMin')} inputMode="decimal" ltr error={error('budgetMin')} {...form.register('budgetMin')} />
            <TextField label={t('web.business.post.budgetMax')} inputMode="decimal" ltr error={error('budgetMax')} {...form.register('budgetMax')} />
          </div>
          <TextField label={t('web.business.post.place')} maxLength={200} autoDirection error={error('deliveryPlace')} {...form.register('deliveryPlace')} />
          <TextField label={t('web.business.post.summary')} multiline rows={3} maxLength={300} autoDirection error={error('summary')} {...form.register('summary')} />
          <TextField label={t('web.business.post.details')} multiline rows={6} maxLength={5000} autoDirection {...form.register('details')} />
          <FileUpload
            label={t('web.business.post.documents')}
            hint={t('web.business.post.documentsHint')}
            kinds={['pdf', 'word', 'excel']}
            max={10}
            error={filesMissing && files.length === 0 ? t('web.business.errors.document') : undefined}
            onChange={(ready, busy) => {
              setFiles(ready);
              setUploading(busy);
            }}
          />
          <Controller
            control={form.control}
            name="openToAll"
            render={({ field }) => (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 font-sans-bold text-sm text-brand-espresso">{t('web.business.post.whoBids')}</legend>
                <div className="flex flex-wrap gap-3">
                  {([true, false] as const).map(all => (
                    <label
                      key={String(all)}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-4 font-sans-bold text-sm text-brand-espresso ${
                        field.value === all ? 'border-brand-primary bg-brand-success-soft' : 'border-brand-border bg-brand-surface'
                      }`}
                    >
                      <input type="radio" name={field.name} checked={field.value === all} onChange={() => field.onChange(all)} className="accent-brand-primary" />
                      {t(all ? 'web.business.post.anyCompany' : 'web.business.post.inviteOnly')}
                    </label>
                  ))}
                </div>
                {!field.value && (
                  <TextField
                    className="mt-2"
                    label={t('web.business.post.invites')}
                    hint={t('web.business.post.invitesHint')}
                    ltr
                    error={error('invites')}
                    {...form.register('invites')}
                  />
                )}
              </fieldset>
            )}
          />
          {post.isError && (
            <p role="alert" className="font-sans-bold text-sm text-brand-danger-text">
              {t(errorMessageKey(post.error))}
            </p>
          )}
          <div className="flex gap-3">
            <Button type="submit" label={t('web.business.post.publish')} loading={post.isPending} disabled={uploading} />
            <Button variant="secondary" label={t('common.cancel')} to={urls.business(lang)} />
          </div>
        </form>
      </Card>
      <HowBiddingWorks />
    </div>
  );
}

export function HowBiddingWorks() {
  const { t } = useTranslation();
  return (
    <Card as="aside" className="col-span-4 border border-brand-border p-6 text-sm leading-relaxed text-brand-espresso">
      <h2 className="mb-2 font-sans-bold text-base">{t('web.business.how.title')}</h2>
      <ul className="flex list-disc flex-col gap-2 ps-5">
        <li>{t('web.business.how.sealed')}</li>
        <li>{t('web.business.how.questions')}</li>
        <li>{t('web.business.how.compare')}</li>
        <li>{t('web.business.how.record')}</li>
      </ul>
    </Card>
  );
}
