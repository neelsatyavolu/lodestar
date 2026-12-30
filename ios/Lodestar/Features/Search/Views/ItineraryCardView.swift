import SwiftUI

/// A collapsed itinerary: badges, one row per slice, price and, once checked, the seller line.
/// Tapping it (wrapped in a NavigationLink) opens `ItineraryDetailView`.
struct ItineraryCardView: View {
    let itinerary: Itinerary
    let badges: [FlightBadge]
    let state: FlightSellerState?
    let trustedOnly: Bool
    let nearby: Set<String>
    var highlighted = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.lg) {
            if !badges.isEmpty { badgeRow }
            ForEach(Array(itinerary.slices.enumerated()), id: \.offset) { index, slice in
                FlightSliceRow(slice: slice, label: FlightText.shortLabel(index: index, of: itinerary), nearby: nearby)
            }
            priceRow
        }
        .card()
        .overlay {
            RoundedRectangle(cornerRadius: Radius.card)
                .strokeBorder(Color.accent, lineWidth: 2)
                .opacity(highlighted ? 1 : 0)
        }
        .motion(Motion.fast, value: highlighted)
        .contentShape(RoundedRectangle(cornerRadius: Radius.card))
        .accessibilityElement(children: .combine)
        .accessibilityHint("Shows the flights and where to book")
    }

    private var badgeRow: some View {
        FlowLayout(spacing: Spacing.xs + 2, lineSpacing: Spacing.xs + 2) {
            ForEach(badges, id: \.self) { badge in
                Pill(text: badge.rawValue, style: badge == .best ? .accent : .neutral,
                     dot: badge == .selfTransfer ? .warn : nil)
            }
        }
    }

    /// Who sells it on the left, once checked, what it costs on the right.
    private var priceRow: some View {
        let price = FlightResults.displayPrice(itinerary, state: state, trustedOnly: trustedOnly)
        return HStack(alignment: .lastTextBaseline, spacing: Spacing.md) {
            if let state {
                FlightSellerLineView(line: .make(state: state, googlePrice: itinerary.price, trustedOnly: trustedOnly))
            }
            Spacer(minLength: 0)
            Text(FlightText.tripKind(itinerary)).textStyle(.caption).foregroundStyle(Color.mute).fixedSize()
            Text(Money.usd(price)).textStyle(.section).monospacedDigit().foregroundStyle(Color.ink)
                .rolls(price)
                .fixedSize()
        }
    }
}

/// One slice: who flies it and when, then the flight as a line from one airport to the other.
struct FlightSliceRow: View {
    let slice: FlightSlice
    let label: String?
    let nearby: Set<String>
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: Spacing.sm) {
                logos
                Text(FlightText.subtitle(slice, label: label)).textStyle(.caption).foregroundStyle(Color.mute).lineLimit(1)
            }
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    end(slice.depart, slice.origin)
                    middle.fixedSize(horizontal: false, vertical: true)
                    end(slice.arrive, slice.destination, shift: FlightText.dayShift(slice))
                }
            } else {
                HStack(alignment: .center, spacing: Spacing.md) {
                    end(slice.depart, slice.origin).fixedSize()
                    middle
                    end(slice.arrive, slice.destination, shift: FlightText.dayShift(slice), alignment: .trailing).fixedSize()
                }
            }
        }
    }

    private func end(_ time: String?, _ code: String?, shift: Int = 0, alignment: HorizontalAlignment = .leading) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 2) {
                Text(time.map(ClockText.flightClock) ?? "").textStyle(.headline).fontWeight(.medium).monospacedDigit()
                    .foregroundStyle(Color.ink)
                if shift > 0 {
                    Text("+\(shift)").textStyle(.hint).foregroundStyle(Color.mute).baselineOffset(6)
                }
            }
            Text(code ?? "").textStyle(.label).fontWeight(.semibold)
                .foregroundStyle(code.map(nearby.contains) == true ? Color.accent : Color.mute)
        }
    }

    private var middle: some View {
        VStack(spacing: 3) {
            Text(DurationText.minutes(slice.minutes)).monospacedDigit()
            RouteLine(stops: slice.stops)
            Text(stops)
        }
        .textStyle(.hint)
        .foregroundStyle(Color.mute)
        .lineLimit(1)
        .frame(maxWidth: .infinity)
    }

    private var stops: String {
        let via = slice.layovers.compactMap(\.airport).joined(separator: ", ")
        return via.isEmpty ? FlightText.stops(slice) : "\(FlightText.stops(slice)) \(via)"
    }

    private var logos: some View {
        HStack(spacing: -6) {
            ForEach(Array(FlightText.airlines(slice).prefix(2).enumerated()), id: \.offset) { _, airline in
                LogoView(airline: airline, size: 22)
            }
        }
    }
}

/// The seller line: spinner while checking, then a dot and who sells it.
struct FlightSellerLineView: View {
    let line: FlightSellerLine

    var body: some View {
        HStack(spacing: Spacing.xs + 2) {
            if line.isLoading { Spinner(size: 10) }
            switch line.tone {
            case .ok: StatusDot(tone: .ok, size: 6)
            case .warn: StatusDot(tone: .warn, size: 6)
            case .none: EmptyView()
            }
            Text("\(Text(line.text).foregroundStyle(line.tone == .none ? Color.mute : Color.charcoal))\(Text(line.suffix ?? "").foregroundStyle(Color.mute))")
                .textStyle(.caption)
                .lineLimit(2)
        }
        .accessibilityElement(children: .combine)
    }
}
