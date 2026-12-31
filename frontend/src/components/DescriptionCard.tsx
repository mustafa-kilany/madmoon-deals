// What the seller wrote, on an item's page and on an auction's: a framed box of its own with dark words
// (grey on the page, it was easy to miss).

import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ReadMoreText } from '@/components/ReadMoreText';
import { Card, Heading } from '@/components/ui';

export function DescriptionCard({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <Card className="border border-brand-border p-5">
      <View className="mb-3 border-b border-brand-border pb-3">
        <Heading className="text-lg">{t('product.description')}</Heading>
      </View>
      <ReadMoreText
        text={text}
        className="font-sans-medium text-base leading-relaxed text-brand-espresso"
      />
    </Card>
  );
}
