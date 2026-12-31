/**
 * @format
 */

import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import { AppRegistry, LogBox } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { applyDirection } from './src/i18n';
import { crashReporter } from './src/services/crashReporter';
import { useSettingsStore } from './src/store/settingsStore';

// NativeWind 4 registers className support on every core component, which
// reads the deprecated ImageBackground export. Not from our code; dev-only.
LogBox.ignoreLogs(['ImageBackground is deprecated']);

// Uncaught JS errors are reported (src/services/crashReporter.ts).
crashReporter.installGlobalHandler();

// Pushes arriving while the app is closed are shown by Android itself; a tap
// opens the app (src/services/push). Nothing to do in the background.
setBackgroundMessageHandler(getMessaging(), async () => {});

AppRegistry.registerComponent(appName, () => App);

// Match the layout direction to the saved language before the first render (restarts once if they
// differ: the first start in Arabic on an English phone). After the line above: an iPhone that restarts
// before the app is registered stops with "AppRegistryBinding::startSurface failed".
applyDirection(useSettingsStore.getState().lang);
