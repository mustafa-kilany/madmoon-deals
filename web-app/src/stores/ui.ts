// What's open right now, like the app's frontend/src/store/uiStore.ts (not kept): the side menu, and
// the filters (a sheet on a phone, W3.3).
import { create } from 'zustand';

type UiState = {
  isMenuOpen: boolean;
  isFiltersOpen: boolean;
  openMenu: () => void;
  closeMenu: () => void;
  openFilters: () => void;
  closeFilters: () => void;
};

export const useUiStore = create<UiState>()(set => ({
  isMenuOpen: false,
  isFiltersOpen: false,
  openMenu: () => set({ isMenuOpen: true }),
  closeMenu: () => set({ isMenuOpen: false }),
  openFilters: () => set({ isFiltersOpen: true }),
  closeFilters: () => set({ isFiltersOpen: false }),
}));
