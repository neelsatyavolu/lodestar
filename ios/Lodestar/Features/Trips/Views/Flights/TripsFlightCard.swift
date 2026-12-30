import SwiftUI

/// The Flights tab's card (`flight-card.tsx`): both airports large with the bearing line between them,
/// the star on it where the plane is, what's happening now, and the facts to have at hand.
struct TripsFlightCard: View {
    let item: TripItem
    let view: TripsFlightView
    let travelers: Int?
    let checkedAt: EpochMillis?
    let liveOn: Bool
    let open: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            VStack(alignment: .leading, spacing: Spacing.lg) {
                HStack(alignment: .top, spacing: Spacing.md) {
                    TripsFlightEnd(end: view.from, arriving: false)
                    TripsFlightEnd(end: view.to, arriving: true)
                }
                TripsFlightTrack(progress: view.progress, label: TripsFlightText.trackLabel(view))
                statusLine
                Hairline()
                facts
                footer
            }
            .padding(.horizontal, Sizes.cardPadding)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Sizes.cardPadding)
        }
        .card(padding: 0)
    }

    private var header: some View {
        Button(action: open) {
            HStack(spacing: Spacing.md) {
                TripsAirlineTile(view: view, size: 36)
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(view.airlineName) \(view.label)")
                        .textStyle(.row)
                        .foregroundStyle(view.isCancelled ? Color.mute : Color.ink)
                        .strikethrough(view.isCancelled)
                    Text([DateText.short(view.from.date), view.aircraft].compactMap { $0 }.joined(separator: "\u{00A0}· "))
                        .textStyle(.caption)
                        .monospacedDigit()
                        .foregroundStyle(Color.mute)
                    if typeSize.isAccessibilitySize { TripsFlightStatusBadge(view: view).padding(.top, Spacing.xs) }
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: Spacing.sm)
                if !typeSize.isAccessibilitySize { TripsFlightStatusBadge(view: view) }
            }
            .padding(Sizes.cardPadding)
            .contentShape(Rectangle())
        }
        .buttonStyle(RowPressStyle())
        .accessibilityLabel("\(view.airlineName) \(view.label), \(view.status)")
        .accessibilityHint("Opens the flight's details")
    }

    @ViewBuilder private var statusLine: some View {
        if let line = TripsFlightText.liveLine(view) {
            toneBar(line, tone: view.tone)
        } else if liveOn && !view.live && !view.isCancelled {
            toneBar("Live status, gate and delays show up within 30 days of the flight.", tone: .idle)
        }
    }

    private func toneBar(_ text: String, tone: TripsFlightView.Tone) -> some View {
        Text(text)
            .textStyle(.body)
            .monospacedDigit()
            .foregroundStyle(tone == .idle ? Color.bodyText : tone.color)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 14)
            .padding(.vertical, Spacing.md)
            .background(tone == .idle ? Color.deep : tone.color.opacity(0.1), in: RoundedRectangle(cornerRadius: Radius.well))
    }

    private var facts: some View {
        let column = GridItem(.flexible(), spacing: Spacing.lg, alignment: .topLeading)
        return LazyVGrid(columns: [column, column], alignment: .leading, spacing: Spacing.md) {
            if let code = item.confirmation { TripsFact(label: "Confirmation") { TripsCopyCode(code: code) } }
            if let count = item.details.guests ?? travelers { TripsFact(label: "Travellers") { Text("\(count)") } }
            if let time = view.from.beThere {
                TripsFact(label: "Be at \(view.from.code ?? "the airport") by") { Text(ClockText.time12(time)) }
            }
            if let baggage = view.to.baggage { TripsFact(label: "Baggage") { Text("Carousel \(baggage)") } }
        }
    }

    @ViewBuilder private var footer: some View {
        let lines = [
            TripsFlightText.shiftLine(view),
            checkedAt.map { "Live from AeroDataBox, checked \($0.asDate.formatted(date: .omitted, time: .shortened))." },
        ].compactMap { $0 }
        if !lines.isEmpty {
            Text(lines.joined(separator: " ")).textStyle(.caption).foregroundStyle(Color.mute)
        }
    }
}

/// The airline's logo, or a plane when the airline isn't known.
struct TripsAirlineTile: View {
    let view: TripsFlightView
    let size: CGFloat

    var body: some View {
        if let code = view.airline {
            LogoView(path: API.Logos.airlinePath(code: code), name: view.airlineName, size: size)
        } else {
            Image(systemName: "airplane").font(.system(size: size * 0.42)).foregroundStyle(Color.charcoal)
                .frame(width: size, height: size)
                .background(Color.elevated, in: RoundedRectangle(cornerRadius: size * 0.24))
                .accessibilityHidden(true)
        }
    }
}

/// One airport on the card: its code large, the city, the local time with its zone (and the old time
/// struck through), the terminal and gate.
struct TripsFlightEnd: View {
    let end: TripsFlightView.End
    let arriving: Bool

    var body: some View {
        let align: HorizontalAlignment = arriving ? .trailing : .leading
        VStack(alignment: align, spacing: Spacing.xxs) {
            Text(end.code ?? "—").textStyle(.hero).foregroundStyle(Color.ink)
                .lineLimit(1).minimumScaleFactor(0.6)
            if let place = end.city ?? end.name { Text(place).textStyle(.body).foregroundStyle(Color.mute).lineLimit(2) }
            time.padding(.top, Spacing.sm)
            if let was = end.was {
                Text(ClockText.time12(was)).textStyle(.caption).monospacedDigit().strikethrough().foregroundStyle(Color.mute)
                    .accessibilityLabel("was \(ClockText.time12(was))")
            }
            Text(TripsFlightText.gateLine(end) ?? "Gate posted on travel day").textStyle(.caption).foregroundStyle(Color.mute)
        }
        .multilineTextAlignment(arriving ? .trailing : .leading)
        .frame(maxWidth: .infinity, alignment: arriving ? .trailing : .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text(arriving ? "Arrive" : "Depart"))
        .accessibilityValue(Text(spoken))
    }

    private var spoken: String {
        [end.name ?? end.city ?? end.code, end.time.map(ClockText.time12), TripsFlightText.gateLine(end)].compactMap { $0 }.joined(separator: ", ")
    }

    @ViewBuilder private var time: some View {
        if let t = end.time {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.xs + 2) {
                Text(ClockText.time12(t)).textStyle(.section).monospacedDigit().foregroundStyle(Color.ink)
                    .contentTransition(.numericText())
                    .motion(value: t)
                if let zone = end.zone { Text(zone).textStyle(.caption).foregroundStyle(Color.mute) }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
        } else {
            Text("Time not saved").textStyle(.body).foregroundStyle(Color.mute)
        }
    }
}
