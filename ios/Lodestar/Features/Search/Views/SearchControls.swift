import SwiftUI

/// "Save trip and get alerts" / "Sign in to save this trip" / "Saved. We'll email you…".
struct TripSaveControl: View {
    let state: TripSaveState
    let isSignedIn: Bool
    var title = "Save trip and get alerts"
    let onSave: () -> Void
    let onSignIn: () -> Void
    let onOpen: (String) -> Void

    var body: some View {
        if let id = state.savedID {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                Image(systemName: "checkmark").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.ink)
                Text("Saved. We'll email you if the price drops.").textStyle(.body).foregroundStyle(Color.mute)
                Button("Set alerts") { onOpen(id) }.buttonStyle(.lodestar(.link))
            }
        } else if !isSignedIn {
            Button(action: onSignIn) {
                Label("Sign in to save this trip", systemImage: "bookmark")
            }
            .buttonStyle(.lodestar(.ghost, small: true))
        } else {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Button(action: onSave) {
                    Label(state.isSaving ? "Saving…" : title, systemImage: "bookmark")
                }
                .buttonStyle(.lodestar(.ghost, small: true, isLoading: state.isSaving))
                .disabled(state.isSaving)
                if let error = state.error { InlineError(message: error) }
            }
        }
    }
}
