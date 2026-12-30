import SwiftUI

/// The top of a trip: its picture, title, dates, travellers and type.
struct TripCoverView: View {
    let model: TripDetailModel
    var leave: () -> Void = {}

    var body: some View {
        let j = model.journey
        VStack(alignment: .leading, spacing: Spacing.lg) {
            TripCoverArt(items: model.trip.items, destination: j.destination, places: model.places, width: 1200)
                .frame(height: 176)
                .frame(maxWidth: .infinity)
                .clipShape(RoundedRectangle(cornerRadius: Radius.card))
            VStack(alignment: .leading, spacing: Spacing.xs + 2) {
                Text(j.title).textStyle(.title).foregroundStyle(Color.ink)
                    .contentTransition(.opacity)
                    .accessibilityAddTraits(.isHeader)
                Text(facts(j)).textStyle(.body).monospacedDigit().foregroundStyle(Color.mute)
                if let countdown = TripsText.countdown(start: j.startDate, end: j.endDate, today: .today()) {
                    Text(countdown).textStyle(.body).monospacedDigit().foregroundStyle(Color.accent)
                }
                if let access = j.access {
                    HStack(spacing: Spacing.md) {
                        Text(access.line).textStyle(.body).foregroundStyle(Color.mute)
                        Button("Leave trip", action: leave).buttonStyle(.lodestar(.link, small: true))
                    }
                }
            }
        }
    }

    private func facts(_ j: Journey) -> String {
        [
            DateText.tripRange(j.startDate, j.endDate),
            TripsText.travellers(j.travelers),
            j.tripType.flatMap { $0 == .unknown ? nil : $0.label },
        ].compactMap { $0 }.joined(separator: "\u{00A0}· ")
    }
}
