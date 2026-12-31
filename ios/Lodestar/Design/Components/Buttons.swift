import SwiftUI

/// Buttons (DESIGN.md). One `.primary` per screen; `.ghost` next to it; `.quiet` and `.link` are text.
/// Usage: `Button("Search") { … }.buttonStyle(.lodestar(.primary))`.
struct LodestarButtonStyle: ButtonStyle {
    enum Kind: Sendable {
        /// Ink fill: the one thing to do here.
        case primary
        /// A soft fill, for everything else.
        case ghost
        /// No fill, charcoal text.
        case quiet
        /// No fill, accent text.
        case link
        /// The soft fill with danger text.
        case destructive
    }

    var kind: Kind = .primary
    var small = false
    var fullWidth = false
    var isLoading = false

    func makeBody(configuration: Configuration) -> some View {
        StyledButton(configuration: configuration, kind: kind, small: small, fullWidth: fullWidth, isLoading: isLoading)
    }
}

private struct StyledButton: View {
    let configuration: ButtonStyleConfiguration
    let kind: LodestarButtonStyle.Kind
    let small: Bool
    let fullWidth: Bool
    let isLoading: Bool
    @Environment(\.isEnabled) private var isEnabled

    var body: some View {
        let pressed = configuration.isPressed
        HStack(spacing: Spacing.sm) {
            if isLoading { Spinner(color: foreground(pressed: pressed)).transition(.scale(scale: 0.95).combined(with: .opacity)) }
            configuration.label.labelStyle(ButtonLabelStyle())
        }
        .textStyle(small ? .buttonSmall : .button)
        .multilineTextAlignment(.center)
        .foregroundStyle(foreground(pressed: pressed))
        .padding(.horizontal, hasChrome ? (small ? 14 : 18) : 0)
        .padding(.vertical, hasChrome ? Spacing.xs : 0)
        .frame(minHeight: hasChrome ? height : nil)
        .frame(maxWidth: fullWidth ? .infinity : nil)
        .background(background(pressed: pressed), in: RoundedRectangle(cornerRadius: small ? Radius.control : Radius.well))
        // Small and text buttons draw shorter than 44 pt; their tap area doesn't.
        .frame(minHeight: Sizes.minTap)
        .contentShape(Rectangle())
        .scaleEffect(pressed && hasChrome ? 0.97 : 1)
        .motion(.spring(duration: 0.25, bounce: 0.2), value: pressed)
        .motion(value: isLoading)
    }

    private var height: CGFloat { small ? Sizes.buttonSmall : Sizes.button }
    private var hasChrome: Bool { kind != .quiet && kind != .link }

    private func foreground(pressed: Bool) -> Color {
        if !isEnabled { return isLoading ? .mute : .stone }
        return switch kind {
        case .primary: .primaryOn
        case .ghost: .ink
        case .quiet: pressed ? .ink : .charcoal
        case .link: pressed ? .accentPressed : .accent
        case .destructive: .danger
        }
    }

    private func background(pressed: Bool) -> Color {
        switch kind {
        case .primary: isEnabled ? (pressed ? .primaryPressed : .primaryFill) : .elevated
        case .ghost, .destructive: .elevated
        case .quiet, .link: .clear
        }
    }
}

/// Icon and title close together, the icon a size below the text.
private struct ButtonLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 7) {
            configuration.icon.font(.system(size: 14, weight: .medium))
            configuration.title
        }
    }
}

extension ButtonStyle where Self == LodestarButtonStyle {
    static func lodestar(_ kind: LodestarButtonStyle.Kind, small: Bool = false, fullWidth: Bool = false,
                         isLoading: Bool = false) -> LodestarButtonStyle {
        LodestarButtonStyle(kind: kind, small: small, fullWidth: fullWidth, isLoading: isLoading)
    }
}

/// A square button holding one icon (close, back, menu).
struct IconButton: View {
    let systemName: String
    let accessibilityLabel: String
    var action: () -> Void

    var body: some View {
        Button(action: action) { IconGlyph(systemName: systemName) }
            .buttonStyle(IconButtonStyle())
            .accessibilityLabel(accessibilityLabel)
    }
}

/// The glyph of an icon button in its 44 pt square, also used as a menu's label.
struct IconGlyph: View {
    let systemName: String

    var body: some View {
        Image(systemName: systemName)
            .font(.system(size: 16, weight: .medium))
            .foregroundStyle(Color.charcoal)
            .frame(width: Sizes.minTap, height: Sizes.minTap)
            .contentShape(Rectangle())
    }
}

private struct IconButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(configuration.isPressed ? Color.pressedFill : .clear, in: RoundedRectangle(cornerRadius: Radius.control))
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .motion(.spring(duration: 0.25, bounce: 0.2), value: configuration.isPressed)
    }
}
