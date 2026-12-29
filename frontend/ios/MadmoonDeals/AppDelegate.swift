import FirebaseCore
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
    return true
  }
}
