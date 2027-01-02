// Saved items (prototype SavedItems): grid of favourited listings, or an
// empty state that sends the user back to browsing. Guests sign in or up first.

import { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { Icon } from '@/components/icons';
import { ProductGrid } from '@/components/ProductGrid';
import { StatusView } from '@/components/StatusView';
import { Button, Heading, Screen, Text } from '@/components/ui';
import { startAuth } from '@/features/auth/authFlow';
import { useUser } from '@/features/auth/sessionStore';
import { useItemsByIds } from '@/features/catalog/hooks/useCatalog';
import type { RootScreenProps } from '@/navigation/types';
import { colors } from '@/theme/colors';
import { useFavoritesStore } from '../store';

export function SavedScreen(props: RootScreenProps<'Saved'>) {
  const { t } = useTranslation();
  const user = useUser();

  if (!user)
    return (
      <Screen
        headerBorder
        header={
          <>
            <BackButton />
            <Heading className="flex-1 text-xl">{t('screens.saved')}</Heading>
          </>
        }
      >
        <View className="flex-1 items-center justify-center gap-4 p-6">
          <Icon name="Heart" size={56} color={`${colors.warmgray}80`} />
          <Text className="text-center font-sans-bold">
            {t('saved.signInPrompt')}
          </Text>
          <Button
            className="px-8"
            size="sm"
            label={t('sidebar.signIn')}
            onPress={() => startAuth({ name: 'Saved' })}
          />
        </View>
      </Screen>
    );

  return <SignedInSaved {...props} />;
}

function SignedInSaved({ navigation }: RootScreenProps<'Saved'>) {
  const { t } = useTranslation();
  const ids = useFavoritesStore(s => s.ids);
  // Only the saved listings are fetched, in the order they were saved.
  const { items: saved, data, isPending, isError, refetch } = useItemsByIds(ids);
  // The server leaves out what sold or was taken down: Home's heart stops counting it too.
  const forget = useFavoritesStore(s => s.forget);
  useEffect(() => {
    const gone = data && ids.filter(id => !data.some(item => item.id === id));
    if (gone?.length) forget(gone);
  }, [data, ids, forget]);

  return (
    <Screen
      headerBorder
      header={
        <>
          <BackButton />
          <Heading className="flex-1 text-xl">{t('screens.saved')}</Heading>
          {saved.length > 0 && (
            <Text className="font-sans-bold text-sm text-brand-warmgray">
              {saved.length}
            </Text>
          )}
        </>
      }
    >
      {isError ? (
        <StatusView status="error" onRetry={refetch} />
      ) : isPending ? (
        <StatusView status="loading" />
      ) : saved.length === 0 ? (
        <View className="flex-1 items-center justify-center gap-4 p-5">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-brand-secondary/20">
            <Icon name="Heart" size={32} color={colors.primaryText} />
          </View>
          <View className="items-center">
            <Heading className="text-lg">{t('saved.emptyTitle')}</Heading>
            <Text className="mt-1 text-center font-sans-medium text-sm text-brand-warmgray">
              {t('saved.emptyBody')}
            </Text>
          </View>
          <Button
            className="px-8"
            label={t('saved.startBrowsing')}
            onPress={() => navigation.navigate('Tabs', { screen: 'Home' })}
          />
        </View>
      ) : (
        <ProductGrid items={saved} gap="gap-4" />
      )}
    </Screen>
  );
}
