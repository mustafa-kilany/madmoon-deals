// Changing the language turns the layout around, which takes a restart. The words must not change on the old page
// first: people saw English on a page laid out for Arabic, then a flash (the owner's iPhone, 2026-12-29).

import { I18nManager } from 'react-native';
import RNRestart from 'react-native-restart';
import i18n, { changeLanguage } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

jest.mock('react-native-restart', () => ({ __esModule: true, default: { restart: jest.fn() } }));

test('the choice is saved and the app restarts, with the old words until then', () => {
  jest.replaceProperty(I18nManager, 'isRTL', true); // running in Arabic
  expect(i18n.language).toBe('ar');
  changeLanguage('en');
  expect(useSettingsStore.getState().lang).toBe('en');
  expect(RNRestart.restart).toHaveBeenCalledTimes(1);
  expect(i18n.language).toBe('ar');
  // A phone that refuses to turn around isn't restarted again: the words change at least.
  changeLanguage('en');
  expect(RNRestart.restart).toHaveBeenCalledTimes(1);
  expect(i18n.language).toBe('en');
});
