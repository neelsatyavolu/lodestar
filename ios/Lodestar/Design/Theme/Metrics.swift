import SwiftUI

/// 4 pt base spacing scale.
enum Spacing {
    static let xxs: CGFloat = 2
    static let xs: CGFloat = 4
    static let sm: CGFloat = 8
    static let md: CGFloat = 12
    static let lg: CGFloat = 16
    static let xl: CGFloat = 24
    static let xxl: CGFloat = 32
    static let xxxl: CGFloat = 48
    /// Phone side gutter.
    static let gutter: CGFloat = 20
    /// Space above a top-level screen's hero, below the safe area. The same on every tab.
    static let screenTop: CGFloat = 20
}

/// Corner radii (DESIGN.md). Chips and segmented controls are capsules.
enum Radius {
    /// Small things inside a control: a code in a field.
    static let small: CGFloat = 6
    static let control: CGFloat = 10
    static let well: CGFloat = 12
    static let card: CGFloat = 16
    static let sheet: CGFloat = 20
}

/// Control sizes (iOS touch sizes where the web is smaller).
enum Sizes {
    static let button: CGFloat = 48
    /// Drawn height of a small button; its tap area still reaches `minTap`.
    static let buttonSmall: CGFloat = 36
    /// The HIG's 44 pt minimum touch target.
    static let minTap: CGFloat = 44
    static let input: CGFloat = 48
    static let chip: CGFloat = 36
    static let bar: CGFloat = 52
    static let statusDot: CGFloat = 8
    static let statusDotInPill: CGFloat = 6
    static let hairline: CGFloat = 1
    static let cardPadding: CGFloat = 16
    static let sheetPadding: CGFloat = 20
}

extension View {
    /// The standard screen background.
    func canvasBackground() -> some View {
        background(Color.canvas.ignoresSafeArea())
    }
}
