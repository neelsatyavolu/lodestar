import SwiftUI

/// "Ways to save": one card per hack with its action link, then the deeper look (web `HackCards`).
struct HackCardsView: View {
    let hacks: [Hack]
    let savings: SavingsState
    let onFind: () -> Void
    let onAction: (Hack) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            ForEach(Array(hacks.enumerated()), id: \.offset) { index, hack in card(hack).rise(delay: Motion.cascade(index)) }
            deeperLook
        }
        .motion(value: savings)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Ways to save")
    }

    @ViewBuilder private var deeperLook: some View {
        if savings == .loading { BearingProgress(label: "Trying other cabins, airports and trip lengths…") }
        if let note = savings.note { Text(note).textStyle(.caption).foregroundStyle(Color.mute) }
        if let title = savings.buttonTitle {
            Button(title, systemImage: "magnifyingglass", action: onFind).buttonStyle(.lodestar(.ghost, fullWidth: true))
        }
    }

    private func card(_ hack: Hack) -> some View {
        Button { onAction(hack) } label: {
            HStack(alignment: .top, spacing: 14) {
                Image(systemName: hack.kind.symbol)
                    .font(.system(size: 17))
                    .foregroundStyle(hack.kind == .ulcc ? Color.warn : Color.charcoal)
                    .frame(width: 24, height: 22)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.md) {
                        Text(hack.title).textStyle(.row).foregroundStyle(Color.ink)
                        Spacer(minLength: 0)
                        if hack.saving > 0 {
                            Text(Money.saving(hack.saving)).textStyle(.row).monospacedDigit().foregroundStyle(Color.ok).fixedSize()
                        }
                    }
                    if !hack.detail.isEmpty {
                        Text(hack.detail).textStyle(.body).foregroundStyle(Color.mute)
                    }
                    if let caution = hack.caution {
                        Text(caution).textStyle(.caption).foregroundStyle(Color.mute)
                    }
                    Text(hack.kind.actionLabel).textStyle(.buttonSmall).foregroundStyle(Color.accent)
                        .padding(.top, Spacing.xs)
                }
                .multilineTextAlignment(.leading)
            }
            .card()
        }
        .buttonStyle(PressStyle())
    }
}

/// "Nearby dates": lowest fare per departure day, from `/api/calendar` (web `DateStrip`).
struct DateStripView: View {
    let days: [DayPrice]
    let selected: LocalDate
    let onPick: (DayPrice) -> Void

    var body: some View {
        if days.count >= 2 {
            let prices = days.map(\.price)
            let low = prices.min() ?? 0
            let high = prices.max() ?? 0
            VStack(alignment: .leading, spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    Text("Nearby dates").textStyle(.row).foregroundStyle(Color.ink)
                    Text("Lowest fare per departure day\(days.first?.returnDate != nil ? ", same trip length" : "")")
                        .textStyle(.caption).foregroundStyle(Color.mute)
                }
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .bottom, spacing: Spacing.xxs) {
                        ForEach(days, id: \.depart) { day in bar(day, low: low, high: high) }
                    }
                }
                .defaultScrollAnchor(.center)
                .scrollClipDisabled()
            }
            .card()
        }
    }

    private func bar(_ day: DayPrice, low: Double, high: Double) -> some View {
        let isSelected = day.depart == selected
        let isMin = day.price == low
        let fraction = high == low ? 0.6 : 0.25 + (day.price - low) / (high - low) * 0.75
        return Button { onPick(day) } label: {
            VStack(spacing: Spacing.xs + 2) {
                Text(Money.usd(day.price)).textStyle(.caption).monospacedDigit()
                    .foregroundStyle(isMin ? Color.accent : isSelected ? Color.ink : Color.mute)
                ZStack(alignment: .bottom) {
                    Color.clear.frame(height: 56)
                    RoundedRectangle(cornerRadius: Radius.small)
                        .fill(isMin ? Color.accent : isSelected ? Color.ink : Color.hairlineHover)
                        .frame(height: 56 * fraction)
                }
                Text(DateText.short(day.depart).replacingOccurrences(of: ",", with: ""))
                    .textStyle(.hint).foregroundStyle(isSelected ? Color.ink : Color.mute)
            }
            .padding(Spacing.xs + 2)
            .frame(minWidth: 64)
            .background(isSelected ? Color.elevated : Color.clear, in: RoundedRectangle(cornerRadius: Radius.well))
            .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.95))
        .accessibilityLabel("\(DateText.short(day.depart)), \(Money.usd(day.price))")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// "Two one-way tickets · $X total" with both cards (the split hack's panel).
struct SplitPanelView: View {
    let caution: String?
    let out: Itinerary
    let back: Itinerary
    let checks: FlightSellerChecks
    let trustedOnly: Bool
    let onClose: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    Text("Two one-way tickets").textStyle(.section).foregroundStyle(Color.ink)
                    Text("\(Money.usd(out.price + back.price)) in total").textStyle(.body).monospacedDigit().foregroundStyle(Color.bodyText)
                }
                Spacer()
                IconButton(systemName: "xmark", accessibilityLabel: "Close", action: onClose)
            }
            if let caution { Text(caution).textStyle(.caption).foregroundStyle(Color.mute) }
            ForEach([out, back]) { it in
                NavigationLink(value: it) {
                    ItineraryCardView(itinerary: it, badges: [], state: checks.state(for: it.id),
                                      trustedOnly: trustedOnly, nearby: [])
                }
                .buttonStyle(PressStyle())
            }
        }
    }
}
