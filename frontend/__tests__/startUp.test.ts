// index.js: the app is registered before the first start restarts it (Arabic on an English phone). An iPhone
// that restarts earlier shows React Native's error page and never the app.

const order: string[] = [];
jest.mock('../App', () => () => null);
jest.mock('@react-native-firebase/messaging', () => ({ getMessaging: jest.fn(), setBackgroundMessageHandler: jest.fn() }));
jest.mock('../src/services/crashReporter', () => ({ crashReporter: { installGlobalHandler: jest.fn() } }));
jest.mock('../src/i18n', () => ({ applyDirection: () => order.push('restart') }));

import { AppRegistry } from 'react-native';

test('the app is registered before a restart for the language', () => {
  jest.spyOn(AppRegistry, 'registerComponent').mockImplementation(() => {
    order.push('registered');
    return '';
  });
  require('../index.js');
  expect(order).toEqual(['registered', 'restart']);
});
