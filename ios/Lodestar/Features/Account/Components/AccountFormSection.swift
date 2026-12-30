import SwiftUI

/// A preferences section: a rule above it (except the first), its title, then its fields.
struct AccountFormSection<Content: View>: View {
    let title: String
    var isFirst = false
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.lg) {
            if !isFirst { Hairline().padding(.vertical, Spacing.sm) }
            Text(title)
                .textStyle(.headline)
                .foregroundStyle(Color.ink)
                .accessibilityAddTraits(.isHeader)
            content()
        }
    }
}
