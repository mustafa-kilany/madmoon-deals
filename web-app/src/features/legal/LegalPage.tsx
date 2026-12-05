// The app's frontend/src/features/legal/LegalScreen.tsx (PLAN.md W3.7, DESIGN.md §6.21): the terms or the
// privacy policy, with the app's own text and version (@app/legal), so accepting them on the website
// counts in the app and the other way round. A white page, as the app's Screen tone="white": the header
// with its line under it, the version, then each section's heading and text.
import { useTranslation } from 'react-i18next';
import { LEGAL_VERSION, legalDocs, type LegalDocId } from '@app/legal';
import { PageHeader } from '~/components/PageHeader';
import { ltr } from '~/components/ui/Ltr';
import { Heading, Text } from '~/components/ui/Text';
import { useLocalized } from '~/hooks/useLang';

export function LegalPage({ doc: id }: { doc: LegalDocId }) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const doc = legalDocs[id];
  return (
    <div className="bg-brand-surface">
      {/* The page container (DESIGN.md §3.2), narrowed on a computer to a readable column (§6.21), with
          the title in it so the title lines up with the text. */}
      <div className="mx-auto w-full lg:max-w-3xl">
        <PageHeader title={localized(doc.title)} border />
        <div className="flex flex-col gap-5 px-5 pb-10 pt-5 lg:px-8">
          {/* The version is a date: read left to right in Arabic too (DESIGN.md §5). */}
          <Text className="text-xs text-brand-warmgray">{t('legal.version', { version: ltr(LEGAL_VERSION) })}</Text>
          {doc.sections.map(section => (
            <section key={section.title.en} className="flex flex-col gap-2">
              <Heading level={2} className="text-base">
                {localized(section.title)}
              </Heading>
              {/* The app's text keeps its line breaks (the "•" lists). */}
              <Text className="whitespace-pre-line text-sm leading-relaxed">{localized(section.body)}</Text>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
