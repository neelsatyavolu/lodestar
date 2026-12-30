import SwiftUI

/// Budget (`budget-tab.tsx`).
struct TripBudgetTab: View {
    let model: TripDetailModel

    @State private var label = ""
    @State private var amount = ""
    @State private var category: CostCategory = .other
    @State private var formError: String?
    @State private var adding = false

    var body: some View {
        let b = model.budget
        VStack(alignment: .leading, spacing: Spacing.xxl) {
            if b.total == 0 {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    SectionHeader(title: "Budget", detail: otherCurrencies(b))
                    EmptyStateView(title: "No costs yet",
                                   message: "Prices from your bookings add up here on their own. Your AI can estimate the rest: meals, activities, gas, fees.")
                    aiButton(PlanPart.budget.draftAction)
                }
            } else {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    TripsSectionHead(title: "Budget", detail: otherCurrencies(b)) { aiButton("Re-estimate").fixedSize() }
                    totals(b)
                }
            }
            otherCosts(b)
            fromPlan
        }
    }

    private func otherCurrencies(_ b: TripsBudget) -> String? {
        b.otherCurrencies.isEmpty ? nil : "Amounts in \(b.otherCurrencies.joined(separator: ", ")) aren't counted."
    }

    private func perPersonLine(_ b: TripsBudget) -> String {
        if let each = b.perPerson, let n = model.journey.travelers {
            return "Around \(Money.amount(each, currency: b.currency)) each for \(n) travellers."
        }
        return "Set how many are going in Edit trip to see it per person."
    }

    /// The total, then each category as a bar: what's paid in ink, what's still an estimate in grey.
    private func totals(_ b: TripsBudget) -> some View {
        let most = max(1, b.lines.map(\.total).max() ?? 1)
        return VStack(alignment: .leading, spacing: Spacing.xl) {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Text(Money.amount(b.total, currency: b.currency))
                    .textStyle(.hero).monospacedDigit().foregroundStyle(Color.ink)
                    .rolls(b.total)
                Text("\(Money.amount(b.paid, currency: b.currency)) paid, about \(Money.amount(b.estimated, currency: b.currency)) to come. \(perPersonLine(b))")
                    .textStyle(.body).monospacedDigit().foregroundStyle(Color.mute)
            }
            ForEach(b.lines) { line in
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                        Text(line.category.label).textStyle(.body).foregroundStyle(Color.ink)
                        Spacer(minLength: Spacing.sm)
                        Text(split(line, b.currency)).textStyle(.caption).foregroundStyle(Color.mute)
                        Text(Money.amount(line.total, currency: b.currency)).textStyle(.row).foregroundStyle(Color.ink)
                    }
                    .monospacedDigit()
                    TripsBudgetBar(paid: line.paid, estimated: line.estimated, most: most)
                }
                .accessibilityElement(children: .combine)
            }
        }
        .card()
        .motion(value: b.total)
    }

    private func split(_ line: TripsBudgetLine, _ currency: String) -> String {
        if line.paid > 0 && line.estimated > 0 { return "\(Money.amount(line.paid, currency: currency)) paid" }
        return line.paid > 0 ? "Paid" : "Estimate"
    }

    private func aiButton(_ title: String) -> some View {
        Button(title) { Task { await model.draft(.budget) } }
            .buttonStyle(.lodestar(.ghost, small: true, isLoading: model.drafter.running == .budget))
            .disabled(model.drafter.isBusy)
    }

    private func otherCosts(_ b: TripsBudget) -> some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            SectionHeader(title: "Other costs", detail: "Things that aren't a booking. Tick paid once they are.")
            if !model.trip.costs.isEmpty {
                VStack(spacing: 0) {
                    ForEach(model.trip.costs) { cost in
                        costRow(cost)
                        if cost.id != model.trip.costs.last?.id { Hairline().padding(.leading, 54) }
                    }
                }
                .card(padding: 0)
                .motion(value: model.trip.costs.map(\.id))
            }
            addForm(currency: b.currency)
        }
    }

    private func costRow(_ cost: TripCost) -> some View {
        HStack(spacing: Spacing.xs) {
            TripsCheckbox(isOn: cost.paid, label: "Paid: \(cost.label)") { Task { await model.setPaid(cost, !cost.paid) } }
            TripsAmountRow(title: cost.label, detail: Self.costSource(cost),
                           amount: Money.amount(cost.amount, currency: cost.currency), isPaid: cost.paid)
            IconButton(systemName: "trash", accessibilityLabel: "Delete \(cost.label)") { Task { await model.deleteCost(cost.id) } }
        }
        .padding(.horizontal, Spacing.xs)
        .padding(.vertical, Spacing.xs)
    }

    private func addForm(currency: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            LodestarField(label: "Add a cost", text: $label, placeholder: "Gas, tips, resort fee")
            HStack(alignment: .bottom, spacing: Spacing.sm) {
                MenuField(label: "Category", selection: $category, options: CostCategory.knownCases) { $0.label }
                LodestarField(label: "Amount (\(currency))", text: $amount, placeholder: "0", keyboard: .decimalPad)
            }
            if let formError { InlineError(message: formError) }
            Button("Add cost") {
                adding = true
                Task {
                    formError = await model.addCost(label: label, amount: amount, category: category)
                    if formError == nil { label = ""; amount = "" }
                    adding = false
                }
            }
            .buttonStyle(.lodestar(.ghost, fullWidth: true, isLoading: adding))
            .disabled(adding)
        }
        .card()
    }

    @ViewBuilder private var fromPlan: some View {
        let priced = model.trip.items.compactMap { item in TripsBudget.entry(for: item).map { (item, $0) } }
        if !priced.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.md) {
                SectionHeader(title: "From your plan")
                VStack(spacing: 0) {
                    ForEach(priced, id: \.0.id) { item, entry in
                        TripsAmountRow(title: item.title,
                                       detail: "\(TripsBudget.category(of: item.kind).label) · \(entry.paid ? "paid" : "estimate")",
                                       amount: Money.amount(entry.amount, currency: item.details.currencyCode), isPaid: entry.paid)
                            .padding(.horizontal, Sizes.cardPadding)
                            .padding(.vertical, Spacing.md)
                        if item.id != priced.last?.0.id { Hairline().padding(.leading, Sizes.cardPadding) }
                    }
                }
                .card(padding: 0)
            }
        }
    }

    /// "Food and drink · AI estimate" / "· added by an agent".
    nonisolated static func costSource(_ cost: TripCost) -> String {
        let label = cost.category == .unknown ? CostCategory.other.label : cost.category.label
        switch cost.source {
        case .ai: return "\(label) · AI estimate"
        case .agent: return "\(label) · added by an agent"
        default: return label
        }
    }
}

/// One category's bar, as wide as its share of the largest.
private struct TripsBudgetBar: View {
    let paid: Double
    let estimated: Double
    let most: Double

    var body: some View {
        GeometryReader { proxy in
            let unit = proxy.size.width / most
            HStack(spacing: 2) {
                if paid > 0 { Capsule().fill(Color.ink).frame(width: max(4, paid * unit)) }
                if estimated > 0 { Capsule().fill(Color.stone).frame(width: max(4, estimated * unit - (paid > 0 ? 2 : 0))) }
            }
        }
        .frame(height: 6)
        .accessibilityHidden(true)
    }
}

/// A cost: what it is, where it comes from, and how much ("~" while it's an estimate).
private struct TripsAmountRow: View {
    let title: String
    let detail: String
    let amount: String
    let isPaid: Bool

    var body: some View {
        HStack(spacing: Spacing.md) {
            VStack(alignment: .leading, spacing: Spacing.xxs) {
                Text(title).textStyle(.row).foregroundStyle(Color.ink)
                Text(detail).textStyle(.caption).foregroundStyle(Color.mute)
            }
            Spacer(minLength: 0)
            Text((isPaid ? "" : "~") + amount).textStyle(.row).monospacedDigit().foregroundStyle(isPaid ? Color.ink : Color.mute)
        }
        .accessibilityElement(children: .combine)
    }
}
