import SwiftUI

/// One itinerary in full: every leg and layover, then "Who sells this" with the seller check.
/// Opening it starts the seller check when none exists. `accessory` hosts Save to Trips.
struct ItineraryDetailView<Accessory: View>: View {
    let itinerary: Itinerary
    let checks: FlightSellerChecks
    let trustedOnly: Bool
    @ViewBuilder var accessory: () -> Accessory

    @Environment(\.openURL) private var openURL

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.xl) {
                summary
                ForEach(Array(itinerary.slices.enumerated()), id: \.offset) { index, slice in
                    FlightSliceDetail(slice: slice, label: FlightText.longLabel(index: index, of: itinerary))
                }
                VStack(alignment: .leading, spacing: Spacing.md) {
                    Text("Who sells this").textStyle(.section).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
                    sellers.card()
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Spacing.xxxl)
        }
        .canvasBackground()
        .pageBar(title)
        .onAppear { checks.checkIfNeeded(itinerary) }
    }

    private var title: String {
        guard let first = itinerary.slices.first, let from = first.origin, let to = first.destination else { return "Flight" }
        return "\(from) to \(to)"
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                let price = FlightResults.displayPrice(itinerary, state: checks.state(for: itinerary.id), trustedOnly: trustedOnly)
                Text(Money.usd(price)).textStyle(.hero).monospacedDigit().foregroundStyle(Color.ink).rolls(price)
                Text(FlightText.tripKind(itinerary)).textStyle(.body).foregroundStyle(Color.mute)
            }
            Button { open(itinerary.bookingURL) } label: {
                Label("Book on Google Flights", systemImage: "arrow.up.right")
            }
            .buttonStyle(.lodestar(.primary, fullWidth: true))
            Text("Lodestar never sells tickets. Google Flights opens this exact itinerary and sends you to the seller.")
                .textStyle(.caption).foregroundStyle(Color.mute)
            accessory()
        }
    }

    @ViewBuilder private var sellers: some View {
        switch checks.state(for: itinerary.id) {
        case nil:
            if itinerary.tfs == nil {
                Text("Google didn't give a booking token for this fare, so its sellers can't be checked.")
                    .textStyle(.body).foregroundStyle(Color.mute)
                Button("Open on Google Flights") { open(itinerary.bookingURL) }.buttonStyle(.lodestar(.link))
            } else {
                Button("Check sellers") { checks.check(itinerary) }.buttonStyle(.lodestar(.ghost, small: true))
            }
        case .loading:
            VStack(alignment: .leading, spacing: Spacing.sm) {
                ForEach(0..<3, id: \.self) { _ in Skeleton(height: 48, radius: Radius.well, fill: .deep) }
                BearingProgress(label: SellerCopy.loading)
            }
        case .failed(let message):
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text(message).textStyle(.body).foregroundStyle(Color.mute)
                HStack(spacing: Spacing.sm) {
                    Button("Try again") { checks.check(itinerary) }.buttonStyle(.lodestar(.ghost, small: true))
                    Button("Open on Google Flights") { open(itinerary.bookingURL) }.buttonStyle(.lodestar(.link))
                }
            }
        case .done(let check):
            SellersPanelView(check: check, trustedOnly: trustedOnly)
        }
    }

    private func open(_ string: String) {
        if let url = URL(string: string) { openURL(url) }
    }
}

extension ItineraryDetailView where Accessory == EmptyView {
    init(itinerary: Itinerary, checks: FlightSellerChecks, trustedOnly: Bool) {
        self.init(itinerary: itinerary, checks: checks, trustedOnly: trustedOnly) { EmptyView() }
    }
}

/// "Outbound · Thu, Nov 26 · 5h 30m · 312 kg CO₂", then legs with layovers between them.
struct FlightSliceDetail: View {
    let slice: FlightSlice
    let label: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            VStack(alignment: .leading, spacing: 3) {
                Text(FlightText.sliceHeader(slice, label: label)).textStyle(.row).foregroundStyle(Color.ink)
                if let co2 = FlightText.co2(slice) {
                    Label(co2, systemImage: "leaf").textStyle(.caption).foregroundStyle(Color.mute)
                }
            }
            ForEach(Array(slice.legs.enumerated()), id: \.offset) { index, leg in
                FlightLegDetail(leg: leg)
                if index < slice.layovers.count { layover(slice.layovers[index]) }
            }
            if slice.selfTransfer {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                    StatusDot(tone: .warn)
                    Text(SellerCopy.selfTransfer).textStyle(.caption).foregroundStyle(Color.bodyText)
                }
            }
        }
        .card()
    }

    private func layover(_ l: Layover) -> some View {
        HStack(spacing: Spacing.sm) {
            if l.needsCaution { StatusDot(tone: .warn) }
            Text(FlightText.layover(l)).textStyle(.caption)
                .foregroundStyle(l.needsCaution ? Color.bodyText : Color.mute)
        }
        .inset(padding: 10)
        .accessibilityElement(children: .combine)
    }
}

/// Times down the left; the airports, and the flight between them, down the right.
struct FlightLegDetail: View {
    let leg: FlightLeg
    @ScaledMetric(relativeTo: .body) private var timeColumn: CGFloat = 76

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            endpoint(time: leg.depart, name: leg.fromName ?? leg.from, code: leg.from)
            HStack(alignment: .top, spacing: Spacing.sm) {
                LogoView(airline: leg.airline, size: 24).frame(width: timeColumn, alignment: .leading)
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    Text(FlightText.legLine(leg)).textStyle(.caption).foregroundStyle(Color.mute)
                    amenities
                }
            }
            endpoint(time: leg.arrive, name: leg.toName ?? leg.to, code: leg.to)
        }
        .accessibilityElement(children: .combine)
    }

    private func endpoint(time: String, name: String, code: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
            Text(ClockText.flightClock(time)).textStyle(.row).monospacedDigit().foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.7)
                .frame(width: timeColumn, alignment: .leading)
            Text("\(Text(name).foregroundStyle(Color.ink)) \(Text(code).foregroundStyle(Color.mute))").textStyle(.body)
        }
    }

    @ViewBuilder private var amenities: some View {
        let wifi = leg.amenities?.wifi == true
        let power = leg.amenities?.hasPower == true
        if wifi || power {
            HStack(spacing: Spacing.md) {
                if wifi { Label("Wi-Fi", systemImage: "wifi") }
                if power { Label("Power", systemImage: "powerplug") }
            }
            .textStyle(.caption).foregroundStyle(Color.mute)
        }
    }
}
