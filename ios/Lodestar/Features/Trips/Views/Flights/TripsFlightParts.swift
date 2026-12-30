import SwiftUI
import UIKit

extension TripsFlightView.Tone {
    var color: Color {
        switch self {
        case .ok: .ok
        case .warn: .warn
        case .danger: .danger
        case .idle: .mute
        }
    }
}

/// A flight's status: a dot in its tone (pulsing while live) and the word.
struct TripsFlightStatusBadge: View {
    let view: TripsFlightView
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.xs + 2) {
            Circle().fill(view.tone == .idle ? Color.stone : view.tone.color).frame(width: Sizes.statusDot, height: Sizes.statusDot)
                .phaseAnimator(TripsFlightText.pulses(view) && !reduceMotion ? [1, 0.35] : [1]) { dot, opacity in
                    dot.opacity(opacity)
                } animation: { _ in Motion.ease(1) }
            Text(view.status).textStyle(.label).foregroundStyle(view.tone == .idle ? Color.bodyText : view.tone.color)
        }
        .fixedSize()
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Status: \(view.status)")
    }
}

/// A label over its value (the facts on flight and hotel cards).
struct TripsFact<Value: View>: View {
    let label: String
    @ViewBuilder var value: () -> Value

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xxs) {
            Text(label).textStyle(.caption).foregroundStyle(Color.mute)
            value().textStyle(.row).monospacedDigit().foregroundStyle(Color.ink).frame(minHeight: 24)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// A confirmation code that copies on tap.
struct TripsCopyCode: View {
    let code: String
    @State private var copied = false

    var body: some View {
        Button {
            UIPasteboard.general.string = code
            copied = true
            Task {
                try? await Task.sleep(for: .seconds(1.5))
                copied = false
            }
        } label: {
            HStack(spacing: Spacing.xs + 2) {
                Text(code).textStyle(.code).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
                Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.system(size: 12, weight: .medium))
                    .foregroundStyle(copied ? Color.ok : Color.mute)
                    .contentTransition(.symbolEffect(.replace))
            }
            .frame(minHeight: 24)
            .contentShape(Rectangle().inset(by: -10))
        }
        .motion(Motion.fast, value: copied)
        .buttonStyle(.plain)
        .sensoryFeedback(.success, trigger: copied) { _, new in new }
        .accessibilityLabel("Confirmation \(code)")
        .accessibilityHint(copied ? "Copied" : "Copies the code")
    }
}

/// The bearing line between the airports, with the star where the plane is.
struct TripsFlightTrack: View {
    let progress: Double
    let label: String?

    var body: some View {
        VStack(spacing: Spacing.xs) {
            GeometryReader { proxy in
                let arc = BearingArc(size: proxy.size)
                ZStack {
                    arc.path.stroke(Color.hairlineHover, style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [0.1, 6]))
                    arc.path.trim(from: 0, to: progress).stroke(Color.accent, style: StrokeStyle(lineWidth: 2, lineCap: .round))
                    Circle().fill(Color.ink).frame(width: 8, height: 8).position(arc.point(at: 0))
                    Circle().fill(progress >= 1 ? Color.ink : Color.stone).frame(width: 8, height: 8).position(arc.point(at: 1))
                    ZStack {
                        Circle().fill(Color.card).frame(width: 28, height: 28)
                        StarShape().fill(Color.accent).frame(width: 23, height: 23)
                    }
                    .modifier(AlongArc(position: progress > 0 ? progress : 0.5, arc: arc, fadesAtEnds: false))
                }
                .motion(Motion.ease(0.7), value: progress)
            }
            .frame(height: 56)
            if let label {
                Text(label).textStyle(.caption).monospacedDigit().foregroundStyle(Color.mute)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label.map { "Route, \($0)" } ?? "Route")
    }
}
