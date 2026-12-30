import SwiftUI

/// The tabs, their bar, the app-wide sheets and the onboarding hook.
/// Each tab's root view lives in Features/<Name>/ and is owned by that feature.
struct RootView: View {
    @Environment(AppState.self) private var app

    @State private var isTyping = false
    /// Pages are made on first visit, then kept as they were left.
    @State private var opened: Set<AppTab> = []

    var body: some View {
        @Bindable var app = app
        VStack(spacing: 0) {
            // Not a TabView: its bar is glass and it fades two pages of text through each other.
            ZStack {
                ForEach(AppTab.allCases.filter { opened.contains($0) || $0 == app.selectedTab }, id: \.self) { tab in
                    TabPage(tab: tab, selected: app.selectedTab) { root(tab) }
                }
            }
            // Typing gets the bar's room, like the system bar behind a keyboard.
            if !isTyping { AppTabBar(selection: $app.selectedTab) { app.tabReselections += 1 } }
        }
        .tint(Color.accent)
        .canvasBackground()
        .onChange(of: app.selectedTab, initial: true) { _, tab in opened = opened.union([tab]) }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in isTyping = true }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in isTyping = false }
        .sheet(item: $app.sheet, onDismiss: app.startQueuedOnboarding) { sheet in
            sheetContent(sheet)
        }
        .sheet(isPresented: $app.isOnboardingPresented) {
            OnboardingView()
        }
        .onOpenURL { app.open($0) }
    }

    @ViewBuilder private func root(_ tab: AppTab) -> some View {
        switch tab {
        case .search: SearchRootView()
        case .stays: StaysRootView()
        case .plan: PlanRootView()
        case .trips: TripsRootView()
        case .account: AccountRootView()
        }
    }

    @ViewBuilder private func sheetContent(_ sheet: AppSheet) -> some View {
        switch sheet {
        case .signIn: SignInSheet(startMode: .signIn)
        case .register: SignInSheet(startMode: .register)
        case .preferences: PreferencesSheet()
        case .connectAI: AIConnectSheet()
        case .resetPassword(let link): SignInSheet(startMode: .reset, resetLink: link)
        case .web(let url): SafariView(url: url).ignoresSafeArea()
        }
    }
}
