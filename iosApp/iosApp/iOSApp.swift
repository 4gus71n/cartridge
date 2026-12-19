import SwiftUI
import UIKit
import ComposeApp

@main
struct iOSApp: App {
    @UIApplicationDelegateAdaptor private var delegate: AppDelegate

    var body: some Scene {
        WindowGroup {
            ComposeView().ignoresSafeArea() // Compose draws edge to edge and handles insets itself
                .onOpenURL { DeepLink.shared.open(url: $0.absoluteString) } // universal links
        }
    }
}

/** Orientation follows the game being played (LockOrientation in Platform.ios.kt). */
class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        UIInterfaceOrientationMask(rawValue: UInt(Platform_iosKt.supportedOrientationMask))
    }
}

struct ComposeView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        MainViewControllerKt.MainViewController()
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}
}
