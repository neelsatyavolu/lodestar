import SwiftUI
import UIKit

/// Bearing color tokens (DESIGN.md; the same values as `app/globals.css`). Each resolves per appearance,
/// following the system setting or the in-app override (`ThemePreference`). Ink is the primary action and
/// `accent` the one rare color; `ok`, `warn` and `danger` mean status and always sit beside words.
extension Color {
    /// The page.
    static let canvas = Color(dark: 0x0E1013, light: 0xF4F6F8)
    /// Content on the page.
    static let card = Color(dark: 0x16191D, light: 0xFFFFFF)
    /// Chips, secondary buttons and selections.
    static let elevated = Color(dark: 0x20242A, light: 0xE9EDF1)
    /// Wells and inputs inside a card.
    static let deep = Color(dark: 0x121518, light: 0xF0F3F6)
    /// The chosen segment, on `elevated`.
    static let raised = Color(dark: 0x39404A, light: 0xFFFFFF)

    /// Titles, prices.
    static let ink = Color(dark: 0xF1F4F7, light: 0x14181D)
    /// Prose.
    static let bodyText = Color(dark: 0xC6CDD5, light: 0x3A424C)
    /// Field labels, icons.
    static let charcoal = Color(dark: 0xB4BCC6, light: 0x454E59)
    /// Secondary text.
    static let mute = Color(dark: 0x929BA6, light: 0x5C6671)
    /// Disabled only.
    static let stone = Color(dark: 0x59616B, light: 0xA3ACB6)

    static let hairline = Color(dark: 0xDCE8F6, darkAlpha: 0.08, light: 0x14202E, lightAlpha: 0.08)
    static let hairlineStrong = Color(dark: 0xDCE8F6, darkAlpha: 0.14, light: 0x14202E, lightAlpha: 0.14)
    /// Lines that have to be seen: the bearing line, a switch that is off.
    static let hairlineHover = Color(dark: 0xDCE8F6, darkAlpha: 0.30, light: 0x14202E, lightAlpha: 0.30)
    /// A pressed row.
    static let pressedFill = Color(dark: 0x20242A, light: 0xE9EDF1)

    /// Primary button fill: ink, inverted in dark mode.
    static let primaryFill = Color(dark: 0xF1F4F7, light: 0x14181D)
    static let primaryOn = Color(dark: 0x0E1013, light: 0xFFFFFF)
    static let primaryPressed = Color(dark: 0xFFFFFF, light: 0x2B323A)

    /// The one color: links, focus, switches that are on, the star.
    static let accent = Color(dark: 0x86A9FF, light: 0x2559DB)
    static let accentPressed = Color(dark: 0xA5BFFF, light: 0x1B46B4)
    static let accentOn = Color(dark: 0x0C1220, light: 0xFFFFFF)
    /// Behind the star, the chart and the one badge to notice.
    static let accentTint = Color(dark: 0x1B2540, light: 0xE6EDFD)

    static let ok = Color(dark: 0x5FCB93, light: 0x17714A)
    static let warn = Color(dark: 0xE3B257, light: 0x8A5A0B)
    static let danger = Color(dark: 0xF58478, light: 0xB9302A)

    /// Trip day colors (cycle per distinct day). Map pins and day markers only.
    static let dayColors: [Color] = [0x3565E0, 0xE39A2D, 0x23804F, 0xC9403C, 0x7654D6, 0x35A9BC, 0xC0417F, 0x8DB13C]
        .map { Color(hex: $0) }
    /// The text color that reads on each day color.
    static let dayTextColors: [Color] = [0xFFFFFF, 0x1D1303, 0xFFFFFF, 0xFFFFFF, 0xFFFFFF, 0x04191D, 0xFFFFFF, 0x141D04]
        .map { Color(hex: $0) }

    static func dayTextColor(_ index: Int) -> Color {
        dayTextColors[((index % dayTextColors.count) + dayTextColors.count) % dayTextColors.count]
    }

    static func dayColor(_ index: Int) -> Color {
        dayColors[((index % dayColors.count) + dayColors.count) % dayColors.count]
    }
}

extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(uiColor: UIColor(hex: hex, alpha: alpha))
    }

    init(dark: UInt32, darkAlpha: Double = 1, light: UInt32, lightAlpha: Double = 1) {
        let darkColor = UIColor(hex: dark, alpha: darkAlpha)
        let lightColor = UIColor(hex: light, alpha: lightAlpha)
        self.init(uiColor: UIColor { traits in
            traits.userInterfaceStyle == .light ? lightColor : darkColor
        })
    }
}

extension UIColor {
    convenience init(hex: UInt32, alpha: Double = 1) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: CGFloat(alpha)
        )
    }
}

/// The per-device appearance override (web theme toggle: System -> Light -> Dark).
enum ThemePreference: String, CaseIterable, Sendable {
    case system, light, dark

    static let storageKey = "themePreference"

    var colorScheme: ColorScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    var label: String {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }
}
