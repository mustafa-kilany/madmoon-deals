import FirebaseCore
import React
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  // The scene owns the window, but libraries still ask for it here: without this line Firebase Messaging
  // 26.4.0 stops the app as it opens ("window: unrecognized selector").
  var window: UIWindow?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Reads GoogleService-Info.plist (from the Firebase console, iOS app com.madmoondeals).
    FirebaseApp.configure()
    // Photos already seen stay on the phone. The iPhone's own store is so small that a few pages push them out,
    // and each time back they loaded again. Before React Native starts: its downloads take the store they find.
    URLCache.shared = URLCache(memoryCapacity: 32 * 1024 * 1024, diskCapacity: 256 * 1024 * 1024)
    // The app starts in Arabic (src/store/settingsStore.ts). Without this the first start loads left to right
    // and restarts itself while still loading, which an iPhone doesn't always survive (src/i18n applyDirection).
    if UserDefaults.standard.object(forKey: "RCTI18nUtil_forceRTL") == nil {
      RCTI18nUtil.sharedInstance().allowRTL(true)
      RCTI18nUtil.sharedInstance().forceRTL(true)
    }
    return true
  }
}
