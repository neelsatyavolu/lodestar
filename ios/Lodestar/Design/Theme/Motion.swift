import SwiftUI
import UIKit

/// Motion tokens (DESIGN.md): one spring for anything that travels or changes size, a plain ease for color.
/// Use `.motion(_:value:)` and `withMotion`, which do nothing under Reduce Motion.
enum Motion {
    static let spring: Animation = .spring(duration: 0.42, bounce: 0.12)
    static let fast: Animation = ease(0.15)
    static let stagger: Double = 0.01
    /// Only a list's first screenful makes an entrance; rows further down would play it while someone scrolls.
    static let maxCascade = 6

    /// cubic-bezier(0.2, 0, 0, 1)
    static func ease(_ duration: Double) -> Animation {
        .timingCurve(0.2, 0, 0, 1, duration: duration)
    }

    /// The delay of a list's item in its entrance, or nil for one that is simply there.
    static func cascade(_ index: Int) -> Double? {
        index < maxCascade ? Double(index) * stagger : nil
    }

    @MainActor static var isReduced: Bool { UIAccessibility.isReduceMotionEnabled }
}

/// `withAnimation` that is instant under Reduce Motion.
@MainActor
func withMotion<Result>(_ animation: Animation = Motion.spring, _ body: () throws -> Result) rethrows -> Result {
    try withAnimation(Motion.isReduced ? nil : animation, body)
}

private struct MotionModifier<Value: Equatable>: ViewModifier {
    let animation: Animation
    let value: Value
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content.animation(reduceMotion ? nil : animation, value: value)
    }
}

private struct RiseModifier: ViewModifier {
    let delay: Double?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false

    func body(content: Content) -> some View {
        let isPlaced = shown || reduceMotion || delay == nil
        content
            // There in the first third; the movement does the talking.
            .opacity(isPlaced ? 1 : 0)
            .animation(reduceMotion ? nil : Motion.fast.delay(delay ?? 0), value: shown)
            .offset(y: isPlaced ? 0 : 10)
            .onAppear {
                guard !shown else { return }
                withAnimation(reduceMotion ? nil : Motion.spring.delay(delay ?? 0)) { shown = true }
            }
    }
}

extension View {
    /// Animates changes of `value`, unless Reduce Motion is on.
    func motion<Value: Equatable>(_ animation: Animation = Motion.spring, value: Value) -> some View {
        modifier(MotionModifier(animation: animation, value: value))
    }

    /// Rises into place once. Cascade a list with `Motion.cascade(index)`.
    func rise(delay: Double? = 0) -> some View {
        modifier(RiseModifier(delay: delay))
    }

    /// A number that rolls in the direction it changed.
    func rolls<Value: BinaryFloatingPoint>(_ value: Value) -> some View {
        contentTransition(.numericText(value: Double(value))).motion(value: Double(value))
    }
}

extension AnyTransition {
    /// What a disclosure reveals: it slides out from under its header. Clip the container.
    static var unfold: AnyTransition {
        .asymmetric(insertion: .move(edge: .top).combined(with: .opacity), removal: .opacity)
    }

    /// One tab taking another's place: the old one melts away, the new one eases in, and nothing moves.
    /// Put it in a `ZStack(alignment: .top)`, so both can be there for a moment.
    @MainActor static var dissolve: AnyTransition {
        guard !Motion.isReduced else { return .identity }
        return .asymmetric(insertion: .opacity.animation(.easeInOut(duration: 0.34).delay(0.09)),
                           removal: .opacity.animation(.easeInOut(duration: 0.16)))
    }

    /// One page taking another's place: it slides in from the side you're heading to, and the old one goes
    /// at once so their text never overlaps.
    static func arrive(isForward: Bool) -> AnyTransition {
        .asymmetric(insertion: .offset(x: isForward ? 16 : -16).combined(with: .opacity.animation(Motion.ease(0.12))), removal: .identity)
    }
}

/// The press of anything filled: it gives a little.
struct PressStyle: ButtonStyle {
    var scale: CGFloat = 0.98

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? scale : 1)
            .motion(.spring(duration: 0.25, bounce: 0.2), value: configuration.isPressed)
    }
}

/// A row on a card: a flat fill while pressed.
struct RowPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(configuration.isPressed ? Color.pressedFill : .clear)
            .motion(Motion.fast, value: configuration.isPressed)
    }
}
