import SwiftUI

/// The trip as a chart (`trip-chart.tsx`): its real stops, where they are, joined in the order you reach
/// them. It stands in for a cover photo and is always drawn from the plan.
struct TripChart: View {
    let items: [TripItem]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drawn: CGFloat = 0
    @State private var arrived = false

    var body: some View {
        let points = TripChartPlot.points(items)
        GeometryReader { proxy in
            let frame = TripChartPlot.Frame(size: proxy.size)
            let dots = points.isEmpty ? TripChartPlot.restDots : Array(points.dropLast())
            ZStack {
                Color.accentTint
                line(points, in: frame)
                    .trim(from: 0, to: drawn)
                    .stroke(Color.ink.opacity(0.55), style: StrokeStyle(lineWidth: 1.75, lineCap: .round, lineJoin: .round))
                ForEach(Array(dots.enumerated()), id: \.offset) { index, point in
                    Circle().fill(index == 0 ? Color.ink : Color.accentTint).stroke(Color.ink, lineWidth: 1.75)
                        .frame(width: index == 0 ? 10 : 8, height: index == 0 ? 10 : 8)
                        .position(frame.place(point))
                }
                ZStack {
                    Circle().fill(Color.accentTint).frame(width: 30, height: 30)
                    StarShape().fill(Color.accent).frame(width: 26, height: 26)
                        .scaleEffect(arrived ? 1 : 0.2).opacity(arrived ? 1 : 0)
                }
                .position(frame.place(points.last ?? TripChartPlot.restStar))
            }
        }
        .clipped()
        .accessibilityHidden(true)
        .onAppear(perform: draw)
    }

    private func line(_ points: [CGPoint], in frame: TripChartPlot.Frame) -> Path {
        var path = Path()
        guard let first = points.first else {
            path.move(to: frame.place(TripChartPlot.restDots[0]))
            path.addCurve(to: frame.place(TripChartPlot.restDots[1]),
                          control1: frame.place(CGPoint(x: 210, y: 60)), control2: frame.place(CGPoint(x: 430, y: 60)))
            return path
        }
        path.move(to: frame.place(first))
        points.dropFirst().forEach { path.addLine(to: frame.place($0)) }
        return path
    }

    private func draw() {
        guard !arrived else { return }
        withAnimation(reduceMotion ? nil : .timingCurve(0.3, 0, 0.1, 1, duration: 1.1)) { drawn = 1 }
        withAnimation(reduceMotion ? nil : Motion.spring.delay(0.7)) { arrived = true }
    }
}

/// Where the chart's stops go, in a 640 by 280 frame.
enum TripChartPlot {
    static let size = CGSize(width: 640, height: 280)
    private static let pad: CGFloat = 52
    private static let maxPoints = 24

    /// Without enough pinned stops the chart is a plain arc.
    static let restDots = [CGPoint(x: 90, y: 206), CGPoint(x: 550, y: 206)]
    static let restStar = CGPoint(x: 320, y: 96.5)

    /// Fits the frame into a view, centred.
    struct Frame {
        let size: CGSize

        func place(_ point: CGPoint) -> CGPoint {
            let scale = min(size.width / TripChartPlot.size.width, size.height / TripChartPlot.size.height)
            return CGPoint(x: size.width / 2 + (point.x - TripChartPlot.size.width / 2) * scale,
                           y: size.height / 2 + (point.y - TripChartPlot.size.height / 2) * scale)
        }
    }

    /// Up to 24 stops placed in the frame, north up; a far-off one (the airport at home) is left out.
    static func points(_ items: [TripItem]) -> [CGPoint] {
        let stops = TripsPlan.byItinerary(items.filter { $0.details.isPinned && $0.isLive && $0.kind != .flight && $0.status != .suggested })
            .compactMap { item in item.details.lat.flatMap { lat in item.details.lng.map { (lat: lat, lng: $0) } } }
        guard stops.count >= 3 else { return [] }
        let lat0 = median(stops.map(\.lat)), lng0 = median(stops.map(\.lng))
        let squeeze = cos(lat0 * .pi / 180)
        let all = stops.map { CGPoint(x: ($0.lng - lng0) * squeeze, y: lat0 - $0.lat) }
        let typical = median(all.map { hypot($0.x, $0.y) }) * 6
        let reach = typical > 0 ? typical : 0.02
        let near = Array(all.filter { hypot($0.x, $0.y) <= reach }.prefix(maxPoints))
        let distinct = merged(scaled(near))
        return distinct.count < 3 ? [] : distinct
    }

    private static func scaled(_ points: [CGPoint]) -> [CGPoint] {
        let xs = points.map(\.x), ys = points.map(\.y)
        guard let x0 = xs.min(), let x1 = xs.max(), let y0 = ys.min(), let y1 = ys.max() else { return [] }
        let scale = min((size.width - pad * 2) / max(x1 - x0, 1e-6), (size.height - pad * 2) / max(y1 - y0, 1e-6))
        return points.map {
            CGPoint(x: size.width / 2 + ($0.x - (x0 + x1) / 2) * scale, y: size.height / 2 + ($0.y - (y0 + y1) / 2) * scale)
        }
    }

    /// Two visits to one place are one dot.
    private static func merged(_ points: [CGPoint]) -> [CGPoint] {
        points.enumerated().filter { index, point in
            index == 0 || hypot(point.x - points[index - 1].x, point.y - points[index - 1].y) > 9
        }.map(\.element)
    }

    private static func median<T: Comparable>(_ values: [T]) -> T {
        values.sorted()[values.count / 2]
    }
}

/// A trip's picture: the destination's photo, or its chart until (or unless) there is one.
struct TripCoverArt: View {
    let items: [TripItem]
    let destination: String?
    let places: TripsPlaceCache
    let width: Int

    @State private var photo: String?

    var body: some View {
        ZStack {
            TripChart(items: items)
            if let photo {
                RemoteImage(source: API.Places.photoPath(name: photo, width: width), cornerRadius: 0, placeholder: .clear)
            }
        }
        .task(id: destination) {
            photo = nil
            guard let destination else { return }
            photo = await places.coverPhoto(for: destination)
        }
    }
}
