import SwiftUI

/// The bearing line (DESIGN.md): from one place to another with the star on it. Above a form it fills in as
/// both ends are chosen; while a search runs the star travels along it.
struct BearingLine: View {
    let from: String
    let to: String
    var isBusy = false
    /// Dots along the line, for the nights of a stay.
    var marks = 0

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drawn: CGFloat = 0
    @State private var starAt: CGFloat = BearingArc.rest
    @State private var travel: CGFloat = 0

    private var isSet: Bool { !from.isEmpty && !to.isEmpty }

    var body: some View {
        GeometryReader { proxy in
            let arc = BearingArc(size: proxy.size)
            ZStack {
                arc.path.stroke(Color.hairlineHover, style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [0.1, 7]))
                arc.path.trim(from: 0, to: isSet ? drawn : 0)
                    .stroke(Color.ink, style: StrokeStyle(lineWidth: 2, lineCap: .round))
                ForEach(0..<marks, id: \.self) { index in
                    Circle().fill(Color.canvas).stroke(Color.ink, lineWidth: 2).frame(width: 7, height: 7)
                        .position(arc.point(at: CGFloat(index + 1) / CGFloat(marks + 1)))
                }
                end(at: arc.point(at: 0), isOn: !from.isEmpty)
                end(at: arc.point(at: 1), isOn: !to.isEmpty)
                star(arc)
            }
        }
        .frame(height: 72)
        .accessibilityHidden(true)
        .onAppear(perform: draw)
        .onChange(of: from + "|" + to) { if isSet { draw() } }
        .onChange(of: isBusy, initial: true) { _, busy in setTravel(busy) }
    }

    private func end(at point: CGPoint, isOn: Bool) -> some View {
        Circle().fill(isOn ? Color.ink : Color.stone).frame(width: 9, height: 9).position(point)
            .motion(Motion.fast, value: isOn)
    }

    private func star(_ arc: BearingArc) -> some View {
        ZStack {
            Circle().fill(Color.canvas).frame(width: 34, height: 34)
            StarShape().fill(Color.accent).frame(width: 28, height: 28)
        }
        .modifier(AlongArc(position: isBusy && !reduceMotion ? travel : starAt, arc: arc, fadesAtEnds: isBusy && !reduceMotion))
    }

    /// A new route draws itself, and the star runs out along it to its place.
    private func draw() {
        guard !reduceMotion else {
            drawn = 1
            return
        }
        drawn = 0
        starAt = 0
        withAnimation(.timingCurve(0.3, 0, 0.1, 1, duration: 0.9)) { drawn = 1 }
        withAnimation(.spring(duration: 0.9, bounce: 0.15)) { starAt = BearingArc.rest }
    }

    private func setTravel(_ busy: Bool) {
        travel = 0
        guard busy, !reduceMotion else { return }
        withAnimation(.timingCurve(0.45, 0, 0.4, 1, duration: 1.9).repeatForever(autoreverses: false)) { travel = 1 }
    }
}

/// The arc a bearing line follows, and where a point sits on it.
struct BearingArc: Equatable {
    /// Where the star waits: just past the top.
    static let rest: CGFloat = 0.58
    let size: CGSize

    private var inset: CGFloat { 6 }
    private var start: CGPoint { CGPoint(x: inset, y: size.height - inset) }
    private var end: CGPoint { CGPoint(x: size.width - inset, y: size.height - inset) }
    // The top of the curve is three quarters of the way to its controls; it leaves room for the star.
    private var lift: CGFloat { (size.height - inset - 18) / 0.75 }
    private var control1: CGPoint { CGPoint(x: size.width * 0.27, y: start.y - lift) }
    private var control2: CGPoint { CGPoint(x: size.width * 0.73, y: start.y - lift) }

    var path: Path {
        var path = Path()
        path.move(to: start)
        path.addCurve(to: end, control1: control1, control2: control2)
        return path
    }

    func point(at t: CGFloat) -> CGPoint {
        let u = 1 - t
        let (a, b, c, d) = (u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t)
        return CGPoint(x: a * start.x + b * control1.x + c * control2.x + d * end.x,
                       y: a * start.y + b * control1.y + c * control2.y + d * end.y)
    }
}

/// Moves its content along the arc, so an animation follows the curve instead of cutting across it.
struct AlongArc: ViewModifier, @preconcurrency Animatable {
    var position: CGFloat
    let arc: BearingArc
    let fadesAtEnds: Bool

    var animatableData: CGFloat {
        get { position }
        set { position = newValue }
    }

    func body(content: Content) -> some View {
        content
            .opacity(fadesAtEnds ? min(1, min(position, 1 - position) / 0.12) : 1)
            .position(arc.point(at: position))
    }
}

/// Work in progress as a bearing line: the star crosses from one side to the other for as long as it runs.
struct BearingProgress: View {
    let label: String
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var across = false

    var body: some View {
        HStack(spacing: Spacing.md) {
            ZStack(alignment: across ? .trailing : .leading) {
                Capsule().fill(Color.hairlineHover).frame(height: 1.5)
                StarShape().fill(Color.accent).frame(width: 16, height: 16)
            }
            .frame(width: 72, height: 20)
            Text(label).textStyle(.body).foregroundStyle(Color.mute)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.timingCurve(0.45, 0, 0.4, 1, duration: 1.5).repeatForever(autoreverses: true)) { across = true }
        }
    }
}

/// A flight as a short bearing line: a dot for each stop on the way.
struct RouteLine: View {
    let stops: Int
    var plane: Color = .card

    var body: some View {
        ZStack {
            Capsule().fill(Color.hairlineHover).frame(height: 1.5)
            HStack(spacing: 0) {
                ForEach(0..<min(stops, 3), id: \.self) { _ in
                    Spacer(minLength: 0)
                    Circle().fill(plane).stroke(Color.mute, lineWidth: 1.5).frame(width: 7, height: 7)
                }
                Spacer(minLength: 0)
            }
        }
        .frame(height: 8)
        .accessibilityHidden(true)
    }
}
