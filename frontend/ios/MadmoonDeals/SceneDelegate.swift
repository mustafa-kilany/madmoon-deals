import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import UIKit

class SceneDelegate: RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    dependencyProvider = RCTAppDependencyProvider()
    reactNativeFactory = RCTReactNativeFactory(delegate: self)
    window = UIWindow(windowScene: windowScene)
    (UIApplication.shared.delegate as? AppDelegate)?.window = window
    
    #if DEBUG
    let devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
    reactNativeFactory?.devMenuConfiguration = devMenuConfiguration
    #endif
    
    reactNativeFactory?.startReactNative(
      withModuleName: "MadmoonDeals",
      in: window,
      connectionOptions: connectionOptions
    )

    // Changing the language restarts the app, to turn the pages around (src/i18n). The old page stays on top
    // until the new one is drawn, then fades: the screen was empty in between, black on a phone in dark mode.
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(coverRestart),
                       name: NSNotification.Name("RCTTriggerReloadCommandNotification"), object: nil)
    center.addObserver(self, selector: #selector(restarted),
                       name: NSNotification.Name("RCTContentDidAppearNotification"), object: nil)
  }

  private var cover: UIView?

  @objc private func coverRestart() {
    guard Thread.isMainThread, cover == nil, let window,
          let page = window.snapshotView(afterScreenUpdates: false) else { return }
    window.addSubview(page)
    cover = page
    // Whatever happens to the restart, the cover never stays.
    uncover(after: 6)
  }

  @objc private func restarted() {
    // Drawn, but still empty: the pages follow once the saved session has been read.
    uncover(after: 0.5)
  }

  private func uncover(after seconds: Double) {
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
      guard let page = self?.cover else { return }
      self?.cover = nil
      UIView.animate(withDuration: 0.3, animations: { page.alpha = 0 }, completion: { _ in page.removeFromSuperview() })
    }
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}
