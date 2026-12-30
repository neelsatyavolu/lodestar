import SwiftUI

/// The flight search form card (web `components/search-form.tsx`).
struct SearchFormView: View {
    @Binding var form: SearchForm
    let isSearching: Bool
    let onSubmit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            Segmented(options: [(true, "Round trip"), (false, "One way")], selection: Binding(
                get: { form.roundTrip }, set: { form = form.settingRoundTrip($0) }), fullWidth: true)
            airports
            dates
            choices
            extras
            if let message = form.issue()?.message { InlineError(message: message) }
            Button(action: onSubmit) {
                Label(isSearching ? "Searching…" : "Search flights", systemImage: "magnifyingglass")
            }
            .buttonStyle(.lodestar(.primary, fullWidth: true))
            .disabled(!form.isReady() || isSearching)
        }
        .card()
    }

    private var airports: some View {
        VStack(spacing: Spacing.sm) {
            AirportFieldView(label: "From", codes: $form.from)
            AirportFieldView(label: "To", codes: $form.to)
        }
        .overlayPreferenceValue(AirportFieldBounds.self) { bounds in
            GeometryReader { proxy in
                if let first = bounds.first, let second = bounds.last {
                    // Airport suggestions open between the fields; the button makes way for them.
                    let isApart = proxy[second].minY - proxy[first].maxY > Spacing.sm + 1
                    swapButton.position(x: proxy.size.width - 36, y: proxy[first].maxY + Spacing.sm / 2)
                        .opacity(isApart ? 0 : 1)
                        .allowsHitTesting(!isApart)
                        .accessibilityHidden(isApart)
                }
            }
        }
    }

    /// Sits on the gap between the two fields.
    private var swapButton: some View {
        Button { withMotion { form = form.swapped() } } label: {
            Image(systemName: "arrow.up.arrow.down")
                .font(.system(size: 14, weight: .medium))
                .foregroundStyle(Color.ink)
                .frame(width: 36, height: 36)
                .background(Color.elevated, in: Circle())
                .background(Color.card, in: Circle().inset(by: -4))
                .frame(width: Sizes.minTap, height: Sizes.minTap)
                .contentShape(Circle())
        }
        .buttonStyle(PressStyle(scale: 0.9))
        .accessibilityLabel("Swap from and to")
    }

    private var dates: some View {
        HStack(alignment: .top, spacing: Spacing.sm) {
            DateField(label: "Depart", date: form.depart, minimum: .today()) { form = form.settingDepart($0) }
            if form.roundTrip {
                DateField(label: "Return", date: form.returnDate ?? form.depart, minimum: form.depart) { form = form.settingReturn($0) }
                    .transition(.move(edge: .trailing).combined(with: .opacity))
            }
        }
        .clipped()
        .motion(value: form.roundTrip)
    }

    private var choices: some View {
        FlowLayout(spacing: Spacing.sm, lineSpacing: 0) {
            MenuPill(title: "Travellers", options: SearchForm.adultChoices.map { ($0, plural($0, "adult")) },
                     selection: $form.adults)
            MenuPill(title: "Cabin", options: Cabin.knownCases.map { ($0, $0.label) }, selection: $form.cabin)
            MenuPill(title: "Stops", options: MaxStops.knownCases.map { ($0, $0 == .any ? "Any stops" : $0.label) },
                     selection: $form.stops)
            MenuPill(title: "Checked bags",
                     options: SearchForm.bagChoices.map { ($0, $0 == 0 ? "No checked bag" : plural($0, "checked bag")) },
                     selection: $form.bags)
        }
    }

    /// Other searches to run alongside this one.
    private var extras: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Also compare").textStyle(.label).foregroundStyle(Color.charcoal)
            FlowLayout(spacing: Spacing.lg, lineSpacing: 0) {
                ToggleChip(title: "Nearby airports", isOn: $form.nearby)
                    .accessibilityHint("Also search airports within 150 km of yours")
                ToggleChip(title: "±3 days", isOn: $form.flexible)
                    .accessibilityHint("Check prices three days either side")
                ToggleChip(title: "Two one-ways", isOn: $form.split)
                    .accessibilityHint("Compare round trips with two separate one-way tickets")
            }
        }
    }
}
