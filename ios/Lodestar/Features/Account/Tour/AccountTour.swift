import SwiftUI
import UIKit

/// Shows the coach-mark tour above everything (tab bar included) in its own passthrough-free
/// window, so it needs no anchors inside other features. Started when onboarding closes.
@MainActor
final class AccountTour {
    static let shared = AccountTour()

    private var window: UIWindow?

    private init() {}

    var isShowing: Bool { window != nil }

    func start(app: AppState) {
        guard window == nil, let scene = Self.activeScene() else { return }
        let model = TourModel(steps: TourStep.steps(signedIn: app.isSignedIn))
        guard !model.isFinished else { return }
        let overlay = TourOverlayView(model: model) { [weak self] in
            self?.stop()
        }
        .environment(app)
        let host = UIHostingController(rootView: overlay)
        host.view.backgroundColor = .clear
        let window = UIWindow(windowScene: scene)
        window.windowLevel = .alert
        window.rootViewController = host
        window.overrideUserInterfaceStyle = Self.storedInterfaceStyle()
        window.makeKeyAndVisible()
        self.window = window
    }

    func stop() {
        window?.isHidden = true
        window = nil
    }

    private static func activeScene() -> UIWindowScene? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    }

    /// The overlay window doesn't inherit `preferredColorScheme`, so apply the stored theme.
    private static func storedInterfaceStyle() -> UIUserInterfaceStyle {
        let raw = UserDefaults.standard.string(forKey: ThemePreference.storageKey) ?? ""
        switch ThemePreference(rawValue: raw) ?? .system {
        case .system: return .unspecified
        case .light: return .light
        case .dark: return .dark
        }
    }
}
