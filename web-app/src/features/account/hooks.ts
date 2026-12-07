// The account page's hooks, like the app's frontend/src/features/auth/hooks/useAccount.ts and the
// blocked-people part of features/offers/hooks/useNegotiation.ts: the same names and query keys. A change
// that answers with the person (`User`) goes into the session store, as the app's useUserMutation does.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { User } from '@app/lib/types';
import type { ProfilePatch } from '@app/services/auth/types';
import { queryKeys } from '~/api/queryClient';
import { useLang } from '~/hooks/useLang';
import { useSignOutHome } from '~/hooks/useLogOut';
import { useSessionStore } from '~/stores/session';
import { toast } from '~/stores/toast';
import { changeAvatar, deleteAccount, exportMyData, getBlockedUsers, removePaymentCard, savePaymentCard, unblockUser, updateProfile } from './api';
import { tokenizeCard } from './card';
import { downloadJson } from './download';

function useUserMutation<T>(mutationFn: (input: T) => Promise<User>) {
  const setUser = useSessionStore(s => s.setUser);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: user => {
      queryClient.setQueryData(queryKeys.me, user);
      setUser(user);
    },
  });
}

export const useUpdateProfile = () => useUserMutation((patch: ProfilePatch) => updateProfile(patch));

export const useChangeAvatar = () => useUserMutation((photo: File) => changeAvatar(photo));

/** Card number → the test token → the account. The number never reaches our API. */
export const useSavePaymentCard = () => useUserMutation(async (cardNumber: string) => savePaymentCard(tokenizeCard(cardNumber)));

export const useRemovePaymentCard = () => useUserMutation<void>(() => removePaymentCard());

export const useBlockedUsers = () => useQuery({ queryKey: queryKeys.blocked, queryFn: getBlockedUsers });

/** Unblocking shows their chats and listings again: refresh both, as the app. */
export function useUnblockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unblockUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
      void queryClient.invalidateQueries({ queryKey: queryKeys.chats });
      void queryClient.invalidateQueries({ queryKey: queryKeys.items });
    },
  });
}

/** S8.4: a copy of the person's data. The app hands it to the phone's share sheet; a browser downloads it. */
export const useExportMyData = () =>
  useMutation({
    mutationFn: async () => downloadJson('madmoon-my-data.json', await exportMyData()),
  });

/** Delete the account on the server (it clears the cookie), then go Home and forget the person here. */
export function useDeleteAccount() {
  const { t } = useTranslation();
  const lang = useLang();
  const signOutHome = useSignOutHome();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: async () => {
      await signOutHome(lang);
      toast.success(t('profile.accountDeleted'));
    },
  });
}
