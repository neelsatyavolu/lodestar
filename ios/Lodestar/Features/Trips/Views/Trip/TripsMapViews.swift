import MapKit
import SwiftUI

/// Pinned items as map annotations: day colours, numbered per day.
struct TripsMap: View {
    let model: TripDetailModel
    /// nil = every day.
    let day: LocalDate?
    var interactive = true
    let select: (String) -> Void
    @State private var camera: MapCameraPosition = .automatic

    var body: some View {
        let items = model.trip.items
        let colors = TripsPlan.dayColorIndex(items)
        let pins = TripsPlan.pinNumbers(items)
        let shown = items.filter { item in
            item.details.isPinned && item.status != .cancelled && (day == nil || item.startDate == day)
        }
        Map(position: $camera, interactionModes: interactive ? .all : []) {
            ForEach(shown) { item in
                if let lat = item.details.lat, let lng = item.details.lng {
                    Annotation(item.title, coordinate: CLLocationCoordinate2D(latitude: lat, longitude: lng)) {
                        Button { select(item.id) } label: {
                            Text(pins[item.id].map(String.init) ?? "")
                                .textStyle(.hint)
                                .fontWeight(.semibold)
                                .monospacedDigit()
                                .foregroundStyle(Color.dayTextColor(colors[item.startDate] ?? 0))
                                .frame(width: 26, height: 26)
                                .background(Color.dayColor(colors[item.startDate] ?? 0), in: Circle())
                                .overlay(Circle().strokeBorder(Color.white, lineWidth: 2))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(item.title)
                    }
                }
            }
        }
        .mapStyle(.standard(pointsOfInterest: .excludingAll))
        .onAppear { camera = Self.framing(shown) }
        // Travel to the chosen day instead of cutting to it.
        .onChange(of: day) { withMotion { camera = Self.framing(shown) } }
    }

    private static func framing(_ items: [TripItem]) -> MapCameraPosition {
        TripsPlan.mapRegion(items).map(MapCameraPosition.region) ?? .automatic
    }
}

/// A small, non-interactive map on Overview; tap opens the full map.
struct TripsMapCard: View {
    let model: TripDetailModel
    let day: LocalDate?
    let open: () -> Void

    var body: some View {
        TripsMap(model: model, day: day, interactive: false) { _ in open() }
            .frame(height: 180)
            .clipShape(RoundedRectangle(cornerRadius: Radius.card))
            .contentShape(Rectangle())
            .onTapGesture(perform: open)
            .accessibilityElement()
            .accessibilityLabel("Map of the trip")
            .accessibilityAddTraits(.isButton)
    }
}

/// Full-screen map with a day filter; tapping a pin opens its place panel.
struct TripsMapSheet: View {
    let model: TripDetailModel
    let select: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var day: LocalDate?

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Map").textStyle(.section).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
                Spacer()
                IconButton(systemName: "xmark", accessibilityLabel: "Close") { dismiss() }
            }
            .padding(.leading, Sizes.sheetPadding)
            .padding(.trailing, Spacing.sm)
            .padding(.top, Spacing.md)
            dayChips
            TripsMap(model: model, day: day) { id in
                dismiss()
                select(id)
            }
            .ignoresSafeArea(edges: .bottom)
        }
        .background(Color.card.ignoresSafeArea())
        .presentationCornerRadius(Radius.sheet)
        .onAppear { day = model.tab == .itinerary ? model.activeDay : nil }
    }

    private var dayChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Spacing.sm) {
                Chip(title: "All days", isOn: day == nil) { day = nil }
                ForEach(model.days, id: \.self) { d in
                    Chip(title: DateText.monthDay(d), isOn: day == d) { day = d }
                }
            }
            .padding(.horizontal, Sizes.sheetPadding)
            .padding(.bottom, Spacing.sm)
        }
    }
}
