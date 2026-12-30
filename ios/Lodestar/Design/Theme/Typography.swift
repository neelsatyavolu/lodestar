import SwiftUI

/// Bundled faces (PostScript names). Registered through `UIAppFonts` in Info.plist.
enum FontFace: String, CaseIterable {
    case sans = "Figtree-Regular"
    case sansMedium = "Figtree-Medium"
    case sansSemibold = "Figtree-SemiBold"
    /// Only for text someone copies letter by letter: confirmation codes, addresses, tokens.
    case mono = "GeistMono-Regular"
    case monoMedium = "GeistMono-Medium"
}

/// The type scale (DESIGN.md: Figtree throughout, weights 400, 500 and 600). Apply with `.textStyle(_:)`,
/// which sets the font (Dynamic Type aware), tracking and line spacing together.
enum TextStyle: CaseIterable {
    /// The line that opens a tab.
    case hero
    /// A trip's name, a pushed page's title.
    case title
    /// A section of a page.
    case section
    /// The name on a card, and a card's price.
    case headline
    /// A row's title.
    case row
    case bodyLG, body
    case button, buttonSmall, chip, label, caption
    /// Under a price or a field. The smallest text in the app.
    case hint
    /// Copyable codes only.
    case code

    var face: FontFace {
        switch self {
        case .hero, .title, .section, .headline: .sansSemibold
        case .row, .button, .buttonSmall, .label: .sansMedium
        case .code: .monoMedium
        case .bodyLG, .body, .chip, .caption, .hint: .sans
        }
    }

    var size: CGFloat {
        switch self {
        case .hero: 34
        case .title: 28
        case .section: 20
        case .headline: 18
        case .row, .button: 16
        case .bodyLG: 17
        case .body: 15
        case .buttonSmall, .chip: 14
        case .label, .caption, .code: 13
        case .hint: 12
        }
    }

    /// Line height as a multiple of the size (CSS `line-height`).
    var lineHeight: CGFloat {
        switch self {
        case .hero: 1.1
        case .title: 1.15
        case .section, .headline: 1.25
        case .row, .button, .buttonSmall, .chip, .label: 1.3
        case .bodyLG, .body: 1.45
        case .caption, .hint, .code: 1.4
        }
    }

    /// Tracking in em.
    var trackingEm: CGFloat {
        switch self {
        case .hero: -0.03
        case .title: -0.025
        case .section: -0.015
        case .headline: -0.01
        default: 0
        }
    }

    var relativeTo: Font.TextStyle {
        switch self {
        case .hero: .largeTitle
        case .title: .title
        case .section: .title3
        case .headline: .headline
        case .row, .bodyLG, .button: .body
        case .body, .buttonSmall, .chip: .subheadline
        case .label, .caption, .code: .footnote
        case .hint: .caption
        }
    }

    var font: Font { .custom(face.rawValue, size: size, relativeTo: relativeTo) }
    var tracking: CGFloat { trackingEm * size }
    /// Figtree's own line is 1.2 of its size.
    var lineSpacing: CGFloat { max(0, (lineHeight - 1.2) * size) }
}

private struct TextStyleModifier: ViewModifier {
    let style: TextStyle

    func body(content: Content) -> some View {
        content
            .font(style.font)
            .tracking(style.tracking)
            .lineSpacing(style.lineSpacing)
    }
}

extension View {
    /// Applies a type style. Times, prices, dates and counts also get `.monospacedDigit()`.
    func textStyle(_ style: TextStyle) -> some View {
        modifier(TextStyleModifier(style: style))
    }
}
