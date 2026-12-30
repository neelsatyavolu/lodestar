import SwiftUI

/// A stop on a day (`stop-card.tsx`): pin, title, status, details, photo and actions.
struct TripsStopCard: View {
    let model: TripDetailModel
    let item: TripItem
    let pin: Int?
    let present: (TripsTripSheet) -> Void

    @State private var confirmRemove = false

    var body: some View {
        let color = TripsPlan.dayColorIndex(model.trip.items)[item.startDate] ?? 0
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(alignment: .top, spacing: Spacing.md) {
                TripsPin(number: pin, symbol: icon, colorIndex: color)
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    titleRow
                    whenLine
                    let sub = TripsText.stopSubtitle(item)
                    if !sub.isEmpty { Text(sub).textStyle(.body).foregroundStyle(Color.mute).lineLimit(2) }
                }
                Spacer(minLength: 0)
                photo
            }
            if let text = item.details.note ?? item.details.why {
                Text(text).textStyle(.body).foregroundStyle(Color.bodyText).lineLimit(3)
            }
            if item.status == .suggested && model.journey.canEdit { ideaButtons }
        }
        .card()
        .opacity(item.status == .cancelled ? 0.6 : 1)
        .contentShape(Rectangle())
        .onTapGesture { present(.place(item.id)) }
        .contextMenu { TripsItemMenu(model: model, item: item, present: present, confirmRemove: $confirmRemove) }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(named: "Open") { present(.place(item.id)) }
        .confirmationDialog("Remove \(item.title)?", isPresented: $confirmRemove, titleVisibility: .visible) {
            Button("Remove", role: .destructive) { Task { await model.removeItem(item.id) } }
        }
        .task(id: item.details.placeId) { await model.places.load(item.details.placeId) }
    }

    private var icon: String {
        switch item.kind {
        case .flight: "airplane"
        case .stay: "bed.double"
        case .dining: "fork.knife"
        case .transport: "car"
        case .activity: "ticket"
        case .note, .unknown: "note.text"
        }
    }

    private var titleRow: some View {
        FlowLayout(spacing: Spacing.sm) {
            Text(item.title)
                .textStyle(.row)
                .foregroundStyle(item.status == .cancelled ? Color.mute : Color.ink)
                .strikethrough(item.status == .cancelled)
                .multilineTextAlignment(.leading)
            TripsStatusPill(item: item)
            if model.busyItems.contains(item.id) { Spinner() }
        }
    }

    @ViewBuilder private var whenLine: some View {
        let parts = [TripsText.timeRange(item), TripsText.route(item)].compactMap { $0 }
        if !parts.isEmpty {
            Text(parts.joined(separator: "\u{00A0}· ")).textStyle(.body).monospacedDigit().foregroundStyle(Color.bodyText)
        }
    }

    private var ideaButtons: some View {
        HStack(spacing: Spacing.sm) {
            Button("Keep") { Task { await model.patchItem(item.id, TripsRequests.status(.planned)) } }
                .buttonStyle(.lodestar(.ghost, small: true))
            Button("Dismiss") { Task { await model.removeItem(item.id) } }
                .buttonStyle(.lodestar(.quiet, small: true))
        }
        .disabled(model.busyItems.contains(item.id))
    }

    @ViewBuilder private var photo: some View {
        if let name = model.places.state(for: item.details.placeId).value?.photos.first {
            RemoteImage(source: API.Places.photoPath(name: name, width: 320))
                .frame(width: 68, height: 68)
        }
    }
}

/// A stop's number in its day's colour, or what kind of thing it is when it isn't on the map.
struct TripsPin: View {
    let number: Int?
    let symbol: String
    let colorIndex: Int

    var body: some View {
        Group {
            if let number {
                Text("\(number)").textStyle(.hint).fontWeight(.semibold).monospacedDigit()
                    .foregroundStyle(Color.dayTextColor(colorIndex))
                    .frame(width: 26, height: 26)
                    .background(Color.dayColor(colorIndex), in: Circle())
                    .accessibilityLabel("Stop \(number)")
            } else {
                Image(systemName: symbol).font(.system(size: 15)).foregroundStyle(Color.charcoal)
                    .frame(width: 26, height: 26)
                    .accessibilityHidden(true)
            }
        }
    }
}

/// The stop's actions, shared by the card's context menu and the place panel.
struct TripsItemMenu: View {
    let model: TripDetailModel
    let item: TripItem
    let present: (TripsTripSheet) -> Void
    @Binding var confirmRemove: Bool

    var body: some View {
        // A view-only member changes nothing (the server answers 403).
        if model.journey.canEdit { actions }
    }

    @ViewBuilder private var actions: some View {
        if item.kind != .note {
            Button { present(.editStop(item.id)) } label: { Label("Edit", systemImage: "pencil") }
        }
        if item.status == .planned {
            if item.details.reserve == true {
                Button("Doesn't need booking") { patch(TripsRequests.doesNotNeedBooking) }
            } else {
                Button("Needs booking") { patch(TripsRequests.needsBooking) }
            }
            Button("Mark booked") { present(.markBooked(item.id)) }
        }
        if item.status == .suggested {
            Button("Keep") { patch(TripsRequests.status(.planned)) }
        }
        if item.status == .booked {
            Button("Mark cancelled") { patch(TripsRequests.status(.cancelled)) }
        }
        Button(item.status == .suggested ? "Dismiss" : "Remove", role: .destructive) {
            if item.status == .suggested {
                Task { await model.removeItem(item.id) }
            } else {
                confirmRemove = true
            }
        }
    }

    private func patch(_ p: ItemPatch) {
        Task { await model.patchItem(item.id, p) }
    }
}
