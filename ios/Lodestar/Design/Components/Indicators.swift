import SwiftUI

/// A status dot. Green, amber and red appear here, always beside a label.
struct StatusDot: View {
    enum Tone: Sendable {
        case ok, warn, danger, neutral, accent

        var color: Color {
            switch self {
            case .ok: .ok
            case .warn: .warn
            case .danger: .danger
            case .neutral: .stone
            case .accent: .accent
            }
        }
    }

    let tone: Tone
    var size: CGFloat = Sizes.statusDot

    var body: some View {
        Circle().fill(tone.color).frame(width: size, height: size).accessibilityHidden(true)
    }
}

extension StatusDot.Tone {
    /// Green for airline/hotel direct and trusted, yellow for not vetted.
    init(tier: SellerTier) {
        self = tier.isTrusted ? .ok : .warn
    }
}

/// A dot with its label ("Airline direct", "Booked").
struct StatusLabel: View {
    let text: String
    let tone: StatusDot.Tone

    var body: some View {
        HStack(spacing: Spacing.sm) {
            StatusDot(tone: tone)
            Text(text).textStyle(.caption).foregroundStyle(Color.mute)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A small label. `.accent` is the one to notice ("Best").
struct Pill: View {
    enum Style: Sendable { case neutral, accent }

    let text: String
    var style: Style = .neutral
    var dot: StatusDot.Tone?

    var body: some View {
        HStack(spacing: Spacing.xs + 2) {
            if let dot { StatusDot(tone: dot, size: Sizes.statusDotInPill) }
            Text(text)
        }
        .textStyle(.hint)
        .fontWeight(.medium)
        .foregroundStyle(style == .accent ? Color.accent : Color.charcoal)
        .padding(.vertical, 5)
        .padding(.horizontal, 10)
        .background(style == .accent ? Color.accentTint : Color.elevated, in: Capsule())
        .accessibilityElement(children: .combine)
    }
}

/// A small ring for work inside a control.
struct Spinner: View {
    var color: Color = .ink
    var size: CGFloat = 14
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var spinning = false

    var body: some View {
        ZStack {
            Circle().stroke(Color.hairlineStrong, lineWidth: 1.5)
            Circle().trim(from: 0, to: 0.25).stroke(color, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .rotationEffect(.degrees(spinning ? 360 : 0))
        }
        .frame(width: size, height: size)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.linear(duration: 0.8).repeatForever(autoreverses: false)) { spinning = true }
        }
        .accessibilityLabel("Loading")
    }
}

/// A flat placeholder that breathes while a live request runs.
struct Skeleton: View {
    var height: CGFloat = 96
    var radius: CGFloat = Radius.card
    var fill: Color = .card
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dim = false

    var body: some View {
        RoundedRectangle(cornerRadius: radius)
            .fill(fill)
            .frame(height: height)
            .opacity(dim ? 0.55 : 1)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(Motion.ease(0.8).repeatForever(autoreverses: true)) { dim = true }
            }
            .accessibilityHidden(true)
    }
}

/// Segmented progress (onboarding pages, trip draft parts).
struct SegmentedProgress: View {
    let total: Int
    /// Segments up to and including this index (0-based) are filled.
    let current: Int

    var body: some View {
        HStack(spacing: Spacing.xs) {
            ForEach(0..<max(total, 0), id: \.self) { index in
                Capsule().fill(index <= current ? Color.ink : Color.elevated).frame(height: 4)
            }
        }
        .motion(value: current)
        .accessibilityElement()
        .accessibilityLabel("Step \(current + 1) of \(total)")
    }
}
