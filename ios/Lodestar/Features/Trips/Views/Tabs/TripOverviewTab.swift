import SwiftUI

/// Overview (`overview-tab.tsx`).
struct TripOverviewTab: View {
    let model: TripDetailModel
    let present: (TripsTripSheet) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xxl) {
            if model.trip.items.contains(where: { $0.details.isPinned && $0.status != .cancelled }) {
                TripsMapCard(model: model, day: nil) { present(.map) }
            }
            reservations
            // A view-only member gets no budget (the server strips it).
            if model.journey.canEdit { budgetCard }
            TripsIssuesCard(model: model, present: present)
            TripsNotesCard(model: model, present: present)
            TripsLodgingCard(model: model, present: present)
            placesToVisit
        }
    }

    private var firstDay: LocalDate { model.activeDay ?? model.journey.startDate ?? .today() }

    private var reservations: some View {
        let items = model.trip.items
        let booked = items.filter { $0.status == .booked }.count
        let count: (TripsAddItemForm.Choice) -> Int = { choice in
            items.filter { item in
                guard item.status == .booked else { return false }
                switch choice {
                case .rentalCar: return TripsText.isRentalCar(item)
                case .transport: return item.kind == .transport && !TripsText.isRentalCar(item)
                default: return item.kind == choice.kind
                }
            }.count
        }
        let choices: [(TripsAddItemForm.Choice, String, String)] = [
            (.flight, "Flight", "airplane"), (.stay, "Stay", "bed.double"), (.rentalCar, "Rental car", "car"),
            (.transport, "Transport", "tram"), (.activity, "Activity", "ticket"), (.dining, "Dining", "fork.knife"),
        ]
        return VStack(alignment: .leading, spacing: Spacing.md) {
            TripsSectionHead(title: "Reservations", detail: "\(booked) booked, \(model.toBook.count) to book") {
                Button("See all") { withMotion { model.tab = .bookings } }.buttonStyle(.lodestar(.link, small: true)).fixedSize()
            }
            if model.journey.canEdit {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: Spacing.sm)], spacing: Spacing.sm) {
                    ForEach(choices, id: \.0) { choice, label, icon in
                        addTile(label, icon: icon, count: count(choice)) { present(.addItem(choice, firstDay)) }
                    }
                }
            }
        }
    }

    private func addTile(_ label: String, icon: String, count: Int, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: Spacing.md) {
                Image(systemName: icon).font(.system(size: 16)).foregroundStyle(Color.charcoal).frame(width: 22)
                Text(label).textStyle(.row).foregroundStyle(Color.ink)
                Spacer(minLength: 0)
                if count > 0 {
                    Text("\(count)").textStyle(.body).monospacedDigit().foregroundStyle(Color.mute)
                } else {
                    Image(systemName: "plus").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.stone)
                }
            }
            .card(padding: 14)
        }
        .buttonStyle(PressStyle(scale: 0.97))
        .accessibilityLabel("Add \(label.lowercased())")
        .accessibilityValue(count > 0 ? "\(count) booked" : "")
    }

    private var budgetCard: some View {
        let b = model.budget
        return Button { withMotion { model.tab = .budget } } label: {
            HStack(spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Budget").textStyle(.body).foregroundStyle(Color.mute)
                    Text(b.total == 0 ? "Nothing priced yet" : Money.amount(b.total, currency: b.currency))
                        .textStyle(.section).monospacedDigit().foregroundStyle(Color.ink)
                        .rolls(b.total)
                    if b.total > 0 { Text(budgetLine(b)).textStyle(.body).monospacedDigit().foregroundStyle(Color.mute) }
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.stone)
            }
            .card()
        }
        .buttonStyle(PressStyle())
    }

    private func budgetLine(_ b: TripsBudget) -> String {
        ["\(Money.amount(b.paid, currency: b.currency)) paid", b.perPerson.map { "\(Money.amount($0, currency: b.currency)) each" }]
            .compactMap { $0 }.joined(separator: "\u{00A0}· ")
    }

    @ViewBuilder private var placesToVisit: some View {
        let places = TripsPlan.placesToVisit(model.trip.items)
        VStack(alignment: .leading, spacing: Spacing.md) {
            TripsSectionHead(title: "Places to visit") {
                if model.journey.canEdit {
                    Button("Suggest places") { Task { await model.suggest(.dining) } }
                        .buttonStyle(.lodestar(.ghost, small: true, isLoading: model.drafter.suggesting == .dining))
                        .disabled(model.drafter.isBusy || !model.canPlanMeals)
                }
            }
            if places.isEmpty {
                Text("Ideas without a time land here: places to eat and things to do you might fit in.")
                    .textStyle(.body).foregroundStyle(Color.mute)
            } else {
                ForEach(places) { item in
                    TripsStopCard(model: model, item: item, pin: nil, present: present)
                }
            }
        }
    }
}

/// "To sort out": issues worked out from the plan.
struct TripsIssuesCard: View {
    let model: TripDetailModel
    let present: (TripsTripSheet) -> Void

    var body: some View {
        let issues = model.issues()
        if !issues.isEmpty {
            let warns = issues.filter { $0.level == .warn }.count
            VStack(alignment: .leading, spacing: Spacing.md) {
                TripsSectionHead(title: "To sort out") {
                    if warns > 0 { Text("\(warns)").textStyle(.body).monospacedDigit().foregroundStyle(Color.mute) }
                }
                VStack(spacing: 0) {
                    ForEach(issues) { issue in
                        row(issue)
                        if issue.id != issues.last?.id { Hairline().padding(.leading, Sizes.cardPadding) }
                    }
                }
                .card(padding: 0)
            }
        }
    }

    private func row(_ issue: TripsIssue) -> some View {
        Button { if let id = issue.itemId { present(.place(id)) } } label: {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.md) {
                StatusDot(tone: issue.level == .warn ? .warn : .neutral)
                Text(issue.text).textStyle(.body).foregroundStyle(Color.bodyText).multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if issue.itemId != nil {
                    Image(systemName: "chevron.right").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.stone)
                }
            }
            .padding(.horizontal, Sizes.cardPadding)
            .padding(.vertical, 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(RowPressStyle())
        .disabled(issue.itemId == nil)
    }
}

/// Notes with "Add a note" and "Write notes with AI".
struct TripsNotesCard: View {
    let model: TripDetailModel
    let present: (TripsTripSheet) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            TripsSectionHead(title: "Notes") {
                if model.journey.canEdit {
                    Menu {
                        Button("Add a note") { present(.note(nil)) }
                        Button("Write notes with AI") { Task { await model.draft(.notes) } }
                    } label: {
                        IconGlyph(systemName: "ellipsis")
                    }
                    .disabled(model.drafter.isBusy)
                    .accessibilityLabel("Notes actions")
                }
            }
            if model.trip.notes.isEmpty {
                Text("Nothing written yet.").textStyle(.body).foregroundStyle(Color.mute)
            }
            ForEach(model.trip.notes) { note in
                Button { present(.note(note.id)) } label: {
                    VStack(alignment: .leading, spacing: Spacing.xs) {
                        Text(note.title).textStyle(.row).foregroundStyle(Color.ink)
                        Text(note.body).textStyle(.body).foregroundStyle(Color.bodyText).multilineTextAlignment(.leading)
                    }
                    .card()
                }
                .buttonStyle(PressStyle())
                .disabled(!model.journey.canEdit)
            }
        }
    }
}

/// "Hotels and lodging": each run of nights, gaps offered as a row.
struct TripsLodgingCard: View {
    let model: TripDetailModel
    let present: (TripsTripSheet) -> Void

    var body: some View {
        let j = model.journey
        let runs = TripsPlan.nights(start: j.startDate, end: j.endDate, items: model.trip.items)
        if !runs.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.md) {
                TripsSectionHead(title: "Hotels and lodging") {
                    Text(plural(runs.map(\.nights).reduce(0, +), "night")).textStyle(.caption).foregroundStyle(Color.mute)
                }
                VStack(spacing: 0) {
                    ForEach(runs) { run in
                        row(run)
                        if run.id != runs.last?.id { Hairline().padding(.leading, 54) }
                    }
                }
                .card(padding: 0)
            }
        }
    }

    @ViewBuilder private func row(_ run: TripsNightRun) -> some View {
        let dates = "\(DateText.monthDay(run.from)) – \(DateText.monthDay(run.to)) · \(plural(run.nights, "night"))"
        if let stay = run.stay {
            NavRow(title: stay.title,
                   detail: [dates, stay.status == .booked ? "Booked" : "Planned, not booked"].joined(separator: "\u{00A0}· "),
                   symbol: "bed.double") { present(.place(stay.id)) }
        } else if model.journey.canEdit {
            NavRow(title: "No stay yet", detail: "\(dates) · Add a place to stay", symbol: "plus") { present(.addItem(.stay, run.from)) }
        } else {
            VStack(alignment: .leading, spacing: 3) {
                Text("No stay yet").textStyle(.row).foregroundStyle(Color.ink)
                Text(dates).textStyle(.caption).foregroundStyle(Color.mute)
            }
            .padding(Sizes.cardPadding)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
