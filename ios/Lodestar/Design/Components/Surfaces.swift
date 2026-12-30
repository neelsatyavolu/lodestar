import SwiftUI

extension View {
    /// A card: a plane on the page, with no border. Never put one inside another; use `inset()` there.
    func card(padding: CGFloat = Sizes.cardPadding) -> some View {
        self
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.card)
            .clipShape(RoundedRectangle(cornerRadius: Radius.card))
    }

    /// A panel inside a card.
    func inset(padding: CGFloat = Spacing.md) -> some View {
        self
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.deep, in: RoundedRectangle(cornerRadius: Radius.well))
    }
}

/// A 1 pt divider.
struct Hairline: View {
    var body: some View {
        Rectangle()
            .fill(Color.hairline)
            .frame(height: Sizes.hairline)
            .accessibilityHidden(true)
    }
}

/// A section header: title plus optional muted detail, used across tabs and sheets.
struct SectionHeader: View {
    let title: String
    var detail: String?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            Text(title).textStyle(.section).foregroundStyle(Color.ink)
            if let detail {
                Text(detail).textStyle(.body).foregroundStyle(Color.mute)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

/// The line that opens a tab, and a sentence about it.
struct HeroTitle: View {
    let title: String
    var paragraph: String?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            Text(title).textStyle(.hero).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
            if let paragraph {
                Text(paragraph).textStyle(.bodyLG).foregroundStyle(Color.mute)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A tappable row on a card: title, detail, chevron.
struct NavRow: View {
    let title: String
    var detail: String?
    var symbol: String?
    var isDestructive = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                if let symbol {
                    Image(systemName: symbol).font(.system(size: 17)).foregroundStyle(isDestructive ? Color.danger : Color.charcoal)
                        .frame(width: 24).accessibilityHidden(true)
                }
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).textStyle(.row).foregroundStyle(isDestructive ? Color.danger : Color.ink)
                    if let detail {
                        Text(detail).textStyle(.caption).foregroundStyle(Color.mute)
                    }
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.stone)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, Sizes.cardPadding)
            .padding(.vertical, 14)
            .frame(minHeight: 52)
            .contentShape(Rectangle())
        }
        .buttonStyle(RowPressStyle())
    }
}
