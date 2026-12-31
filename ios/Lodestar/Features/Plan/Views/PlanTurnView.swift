import SwiftUI

/// One turn, top to bottom: the prompt, the searches box, status, error, then the canvas
/// with its picks (each a real itinerary card), hacks, tips and follow-ups (web `BoardView`).
struct PlanTurnView<Save: View>: View {
    let turn: PlanTurn
    let isLatest: Bool
    let checks: FlightSellerChecks
    let trustedOnly: Bool
    let onFollowup: (String) -> Void
    @ViewBuilder var save: () -> Save

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xl) {
            Text(turn.prompt)
                .textStyle(.body)
                .foregroundStyle(Color.ink)
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(Color.elevated, in: RoundedRectangle(cornerRadius: Radius.card))
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.leading, Spacing.xxxl)
                .accessibilityLabel("You asked: \(turn.prompt)")
            if let plan = turn.plan, !plan.searches.isEmpty { searchesBox(plan) }
            if let status = turn.status {
                LoadingStateView(message: "\(status)…")
            }
            if let error = turn.error {
                InlineError(message: error).card()
            }
            if let canvas = turn.canvas { canvasView(canvas) }
        }
    }

    // MARK: - Searches

    private func searchesBox(_ plan: TripPlan) -> some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            if !plan.understanding.isEmpty {
                Text(plan.understanding).textStyle(.body).foregroundStyle(Color.bodyText)
            }
            ForEach(Array(plan.searches.enumerated()), id: \.offset) { index, search in
                searchRow(search, progress: turn.searches.indices.contains(index) ? turn.searches[index] : nil)
            }
            if !plan.assumptions.isEmpty {
                Hairline()
                Text("Assumed: \(plan.assumptions.joined(separator: "\u{00A0}· "))").textStyle(.caption).foregroundStyle(Color.mute)
            }
        }
        .card()
    }

    private func searchRow(_ search: PlannedSearch, progress: SearchProgress?) -> some View {
        HStack(alignment: .top, spacing: Spacing.md) {
            stateIcon(progress?.state).frame(width: 18, height: 18).padding(.top, 1)
                .motion(value: progress?.state)
            VStack(alignment: .leading, spacing: 2) {
                Text(search.label).textStyle(.body).foregroundStyle(Color.ink)
                Text(PlanLogic.route(search)).textStyle(.caption).foregroundStyle(Color.mute)
                if !search.why.isEmpty {
                    Text(search.why).textStyle(.caption).foregroundStyle(Color.mute)
                }
            }
            Spacer(minLength: Spacing.sm)
            Text(PlanLogic.outcome(progress)).textStyle(.caption).monospacedDigit().foregroundStyle(Color.mute)
                .lineLimit(1)
                .layoutPriority(1)
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func stateIcon(_ state: SearchProgress.State?) -> some View {
        switch state {
        case .done:
            Image(systemName: "checkmark.circle.fill").font(.system(size: 17)).foregroundStyle(Color.ink)
                .transition(.scale(scale: 0.95).combined(with: .opacity))
        case .error: Image(systemName: "exclamationmark.circle").font(.system(size: 17)).foregroundStyle(Color.danger)
        case .running: Spinner(color: .ink, size: 16)
        default: Circle().strokeBorder(Color.hairlineHover, lineWidth: 1.5).padding(1)
        }
    }

    // MARK: - Canvas

    private func canvasView(_ canvas: Canvas) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xl) {
            VStack(alignment: .leading, spacing: Spacing.md) {
                Text(canvas.headline)
                    .textStyle(turn.hasPicks ? .title : .section)
                    .foregroundStyle(Color.ink)
                if !canvas.summary.isEmpty {
                    Text(canvas.summary).textStyle(.bodyLG).foregroundStyle(Color.bodyText)
                }
                save()
            }
            ForEach(Array(turn.citedPicks.enumerated()), id: \.element.pick.ref) { index, cited in
                pickView(cited.pick, option: cited.option).rise(delay: Motion.cascade(index))
            }
            if let hacks = turn.result?.hacks, !hacks.isEmpty { hacksBox(hacks) }
            if !canvas.tips.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    Text("Good to know").textStyle(.row).foregroundStyle(Color.ink)
                    ForEach(canvas.tips, id: \.self) { Text($0).textStyle(.body).foregroundStyle(Color.bodyText) }
                }
            }
            if isLatest, !turn.isRunning, !canvas.followups.isEmpty {
                FlowLayout(spacing: Spacing.sm, lineSpacing: Spacing.sm) {
                    ForEach(canvas.followups, id: \.self) { followup in
                        Chip(title: followup, isOn: false) { onFollowup(followup) }
                    }
                }
            }
        }
    }

    private func pickView(_ pick: Pick, option: CanvasOption) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            FlowLayout(spacing: Spacing.sm, lineSpacing: Spacing.xs) {
                Pill(text: pick.tag.planLabel, style: pick.tag == .best ? .accent : .neutral)
                Text(pick.title).textStyle(.headline).foregroundStyle(Color.ink)
                if let label = turn.searchLabel(for: option) {
                    Text("from \(label)").textStyle(.caption).foregroundStyle(Color.mute)
                }
            }
            whyText(pick)
            NavigationLink(value: option.itinerary) {
                ItineraryCardView(itinerary: option.itinerary, badges: [], state: checks.state(for: option.itinerary.id),
                                  trustedOnly: trustedOnly, nearby: [])
            }
            .buttonStyle(PressStyle())
        }
    }

    private func whyText(_ pick: Pick) -> some View {
        let why = Text(pick.why).foregroundStyle(Color.bodyText)
        let tradeoff = Text(pick.tradeoff.map { " Tradeoff: \($0)" } ?? "").foregroundStyle(Color.mute)
        return Text("\(why)\(tradeoff)").textStyle(.body)
    }

    private func hacksBox(_ hacks: [CanvasHack]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Ways to pay less").textStyle(.row).foregroundStyle(Color.ink)
            ForEach(Array(hacks.enumerated()), id: \.offset) { _, item in
                let saving = Text(Money.saving(item.hack.saving)).foregroundStyle(Color.ink)
                let title = Text(item.hack.title).foregroundStyle(Color.bodyText)
                let rest = Text(" (\(item.search)). \(item.hack.detail)").foregroundStyle(Color.mute)
                Text("\(saving) \(title)\(rest)").textStyle(.body).monospacedDigit()
            }
        }
        .card()
    }
}

extension Pick.Tag {
    /// "Best", "Cheapest", … (the web capitalises the tag).
    var planLabel: String { self == .unknown ? "Alternative" : rawValue.capitalized }
}
