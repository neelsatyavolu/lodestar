import SwiftUI

/// The star you steer by, centred in its rect (the web's `STAR_PATH`).
struct StarShape: Shape {
    func path(in rect: CGRect) -> Path {
        let unit = min(rect.width, rect.height) / 22
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.midX + x * unit, y: rect.midY + y * unit) }
        var path = Path()
        path.move(to: p(0, -11))
        path.addCurve(to: p(10, 0), control1: p(0.8, -3.8), control2: p(2.5, -1.8))
        path.addCurve(to: p(0, 11), control1: p(2.5, 1.8), control2: p(0.8, 3.8))
        path.addCurve(to: p(-10, 0), control1: p(-0.8, 3.8), control2: p(-2.5, 1.8))
        path.addCurve(to: p(0, -11), control1: p(-2.5, -1.8), control2: p(-0.8, -3.8))
        path.closeSubpath()
        return path
    }
}

/// Lodestar's mark: a place, the line out of it, and the star.
struct Mark: View {
    var size: CGFloat = 28

    var body: some View {
        SwiftUI.Canvas { context, canvas in
            let unit = canvas.width / 64
            var line = Path()
            line.move(to: CGPoint(x: 12 * unit, y: 53 * unit))
            line.addCurve(to: CGPoint(x: 28.5 * unit, y: 21.6 * unit),
                          control1: CGPoint(x: 12.6 * unit, y: 35 * unit), control2: CGPoint(x: 19 * unit, y: 24.5 * unit))
            context.stroke(line, with: .color(.ink), style: StrokeStyle(lineWidth: 5 * unit, lineCap: .round))
            context.fill(Path(ellipseIn: CGRect(x: 5.5 * unit, y: 46.5 * unit, width: 13 * unit, height: 13 * unit)), with: .color(.ink))
            context.fill(StarShape().path(in: CGRect(x: 26 * unit, y: 2 * unit, width: 38 * unit, height: 39 * unit)), with: .color(.accent))
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}
