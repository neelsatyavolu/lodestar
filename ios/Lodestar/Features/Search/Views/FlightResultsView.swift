import SwiftUI

/// The results list: sort tabs, the two toggles, airline chips, count, cards and "Show N more"
/// (web `components/results.tsx`).
struct FlightResultsView: View {
    @Bindable var model: SearchModel
    let result: SearchResult

    var body: some View {
        let shown = model.shown
        VStack(alignment: .leading, spacing: Spacing.lg) {
            controls(count: shown.count)
            carrierChips
            VStack(spacing: Spacing.md) {
                ForEach(Array(shown.prefix(model.limit).enumerated()), id: \.element.id) { index, it in
                    NavigationLink(value: it) {
                        ItineraryCardView(itinerary: it,
                                          badges: FlightResults.badges(it, labels: result.labels, nearby: model.nearby),
                                          state: model.checks.state(for: it.id),
                                          trustedOnly: model.filters.trustedOnly,
                                          nearby: model.nearby,
                                          highlighted: model.highlight == it.id)
                    }
                    .buttonStyle(PressStyle())
                    .id(it.id)
                    .rise(delay: Motion.cascade(index))
                }
                if shown.isEmpty {
                    EmptyStateView(title: "No flights match these filters.")
                }
            }
            .motion(value: shown.map(\.id))
            if shown.count > model.limit {
                Button("Show \(min(FlightResults.pageSize, shown.count - model.limit)) more") { model.showMore() }
                    .buttonStyle(.lodestar(.ghost, fullWidth: true))
            }
        }
    }

    private func controls(count: Int) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack(alignment: .firstTextBaseline) {
                Text(plural(count, "flight")).textStyle(.section).monospacedDigit().foregroundStyle(Color.ink)
                    .rolls(Double(count))
                    .accessibilityAddTraits(.isHeader)
                Spacer()
            }
            Segmented(options: FlightSort.allCases.map { ($0, $0.label) }, selection: $model.filters.sort, fullWidth: true)
            FlowLayout(spacing: Spacing.lg, lineSpacing: 0) {
                ToggleChip(title: "Trusted sellers only", isOn: $model.filters.trustedOnly)
                    .accessibilityHint("Show prices from airlines and established agencies only")
                ToggleChip(title: "Nonstop", isOn: $model.filters.nonstop)
            }
        }
    }

    @ViewBuilder private var carrierChips: some View {
        let carriers = model.carriers
        if carriers.count > 1 {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Spacing.sm) {
                    ForEach(carriers) { carrier in carrierChip(carrier) }
                }
            }
            .scrollClipDisabled()
        }
    }

    private func carrierChip(_ carrier: FlightCarrier) -> some View {
        let isOn = model.filters.airlines.contains(carrier.code)
        return Button { model.toggleAirline(carrier.code) } label: {
            HStack(spacing: Spacing.sm) {
                LogoView(airline: carrier.airline, size: 24)
                Text(carrier.name)
                Text(Money.usd(carrier.minPrice)).monospacedDigit().opacity(0.7)
            }
            .textStyle(.chip)
            .foregroundStyle(isOn ? Color.primaryOn : Color.charcoal)
            .padding(.leading, 6)
            .padding(.trailing, 14)
            .frame(minHeight: Sizes.chip)
            .background(isOn ? Color.primaryFill : Color.elevated, in: Capsule())
            .frame(minHeight: Sizes.minTap)
            .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.96))
        .motion(Motion.fast, value: isOn)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}
