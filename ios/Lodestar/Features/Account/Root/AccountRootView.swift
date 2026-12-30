import SwiftUI

/// The Account tab: who is signed in, Travel preferences, the AI connection, appearance and
/// the session controls. On the web these live in the header pill and its dialogs.
struct AccountRootView: View {
    @Environment(AppState.self) private var app
    @State private var localSheet: AccountLocalSheet?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.xxl) {
                    content
                    AccountAppearanceSection()
                }
                .padding(.horizontal, Spacing.gutter)
                .padding(.top, Spacing.screenTop)
                .padding(.bottom, Spacing.xxxl)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .canvasBackground()
            .statusBarPlane()
            .toolbar(.hidden, for: .navigationBar)
            .refreshable { await app.bootstrap() }
        }
        .sheet(item: $localSheet) { sheet in
            sheetContent(sheet)
        }
    }

    @ViewBuilder private var content: some View {
        switch app.session {
        case .checking:
            LoadingStateView(message: "Checking your account…")
        case .signedOut:
            AccountSignedOutView(open: { localSheet = $0 })
        case .signedIn(let profile):
            AccountSignedInView(profile: profile, open: { localSheet = $0 })
        }
    }

    @ViewBuilder private func sheetContent(_ sheet: AccountLocalSheet) -> some View {
        switch sheet {
        case .forgot: SignInSheet(startMode: .forgot, email: app.account?.email ?? "")
        case .reset: SignInSheet(startMode: .reset)
        case .deleteAccount: DeleteAccountSheet()
        case .agents: AgentsSheet(app: app)
        }
    }
}

/// Sheets the Account tab presents itself (RootView's `AppSheet` covers sign in and preferences).
enum AccountLocalSheet: String, Identifiable {
    case forgot, reset, deleteAccount, agents
    var id: String { rawValue }
}

/// Signed out: why to make an account, Create account / Sign in, preferences for now, reset link.
private struct AccountSignedOutView: View {
    let open: (AccountLocalSheet) -> Void
    @Environment(AppState.self) private var app

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xxl) {
            HeroTitle(title: "Your account",
                      paragraph: "An account saves your travel preferences (home airports, alliances, airlines to prefer or avoid) and applies them to every search, on any device.")
                .rise()
            VStack(spacing: Spacing.sm) {
                ContinueWithXanomButton()
                HStack(spacing: Spacing.sm) {
                    Button("Create account") { app.present(.register) }.buttonStyle(.lodestar(.ghost, fullWidth: true))
                    Button("Sign in") { app.present(.signIn) }.buttonStyle(.lodestar(.ghost, fullWidth: true))
                }
            }
            VStack(alignment: .leading, spacing: 0) {
                NavRow(title: "Travel preferences",
                           detail: "Set alliances and defaults for now. An account keeps them.", symbol: "slider.horizontal.3") {
                    app.present(.preferences)
                }
                Hairline().padding(.leading, 54)
                NavRow(title: "Have a reset link?", detail: "Paste the link from the email to choose a new password.", symbol: "key") {
                    open(.reset)
                }
            }
            .card(padding: 0)
        }
    }
}

/// Signed in: the profile, preferences, AI, and the session controls.
private struct AccountSignedInView: View {
    let profile: AccountProfile
    let open: (AccountLocalSheet) -> Void
    @Environment(AppState.self) private var app

    private var name: String { Preferences.displayName(app.preferences.displayName, email: profile.email) }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xxl) {
            HStack(spacing: Spacing.lg) {
                Monogram(name: name, size: 60)
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    Text(name).textStyle(.title).foregroundStyle(Color.ink)
                        .lineLimit(2).minimumScaleFactor(0.7)
                        .accessibilityAddTraits(.isHeader)
                    Text(profile.email).textStyle(.body).foregroundStyle(Color.mute).lineLimit(1).truncationMode(.middle)
                    if let since = AccountFormatting.memberSince(profile.createdAt) {
                        Text(since).textStyle(.body).foregroundStyle(Color.mute)
                    }
                }
            }
            .rise()
            VStack(alignment: .leading, spacing: 0) {
                NavRow(title: "Travel preferences", detail: AccountFormatting.preferencesSummary(app.preferences), symbol: "slider.horizontal.3") {
                    app.present(.preferences)
                }
                Hairline().padding(.leading, 54)
                NavRow(title: "Agents", detail: "Connect Claude, ChatGPT or Codex to your trips", symbol: "point.3.connected.trianglepath.dotted") {
                    open(.agents)
                }
            }
            .card(padding: 0)
            AccountXanomSection(profile: profile)
            AccountAISection()
            AccountSessionSection(open: open)
        }
    }
}
