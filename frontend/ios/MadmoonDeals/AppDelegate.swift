import FirebaseCore
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Reads GoogleService-Info.plist (from the Firebase console, iOS app com.madmoondeals).
    FirebaseApp.configure()
    return true
  }
}
