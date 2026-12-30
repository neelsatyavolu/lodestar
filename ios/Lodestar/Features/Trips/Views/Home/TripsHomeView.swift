import SwiftUI

/// Sheets the Trips home can open.
enum TripsHomeSheet: String, Identifiable {
    case newTrip, email, flint, wanderlog
    var id: String { rawValue }
}

/// Trips home (`components/journeys/journeys.tsx`).
struct TripsHomeView: View {
    static let heroParagraph = "Plan any trip day by day, with what to book, a checklist and a budget. Forward a confirmation or connect Flint and bookings file themselves."

    let model: TripsListModel
    let open: (TripsRoute) -> Void

    @Environment(\.isTabShowing) private var isTabShowing
    @State private var sheet: TripsHomeSheet?
    @State private var showPast = false

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.xxl) {
                    VStack(alignment: .leading, spacing: Spacing.xl) {
                        HeroTitle(title: "Trips", paragraph: Self.heroParagraph)
                        actions
                        TripsMessages(error: model.error, notice: model.notice)
                    }
                    content
                }
                .padding(.horizontal, Spacing.gutter)
                .padding(.top, Spacing.screenTop)
                .padding(.bottom, Spacing.xxxl)
            }
            .task(id: model.app.focusedSavedTripID) { await focusSavedTrip(proxy) }
        }
        .canvasBackground()
        .statusBarPlane()
        .toolbar(.hidden, for: .navigationBar)
        .refreshable { await model.load() }
        .task(id: isTabShowing) { if isTabShowing { await model.load() } }
        .sheet(item: $sheet, content: sheetView)
    }

    /// "Set alerts" after a save in Search or Plan: reload so the new watch is listed, then scroll to it.
    private func focusSavedTrip(_ proxy: ScrollViewProxy) async {
        guard let id = model.app.focusedSavedTripID else { return }
        await model.fares.load()
        guard !Task.isCancelled else { return }
        model.app.focusedSavedTripID = nil
        guard model.fares.trips.contains(where: { $0.id == id }) else { return }
        withMotion { proxy.scrollTo(id, anchor: .top) }
    }

    private var actions: some View {
        FlowLayout(spacing: Spacing.sm) {
            Button { sheet = .newTrip } label: { Label("Plan a trip", systemImage: "plus") }
                .buttonStyle(.lodestar(.primary))
            Menu {
                Button("Forward by email") { sheet = .email }
                Button("Connect Flint") { sheet = .flint }
                Button("Import from Wanderlog") { sheet = .wanderlog }
            } label: {
                Label("Bring in trips", systemImage: "square.and.arrow.down")
            }
            .buttonStyle(.lodestar(.ghost))
        }
    }

    @ViewBuilder private var content: some View {
        switch model.state {
        case .idle, .loading:
            SkeletonList(count: 2, height: 320)
        case .failed(let message):
            ErrorStateView(message: message) { Task { await model.load() } }
        case .loaded(let list):
            loaded(list)
        }
    }

    @ViewBuilder private func loaded(_ list: JourneyList) -> some View {
        if !list.mail.isEmpty {
            TripsMailCard(model: model, mail: list.mail)
        }
        if !list.unfiled.isEmpty {
            TripsUnfiledSection(model: model, items: list.unfiled, journeys: list.journeys.filter { $0.journey.isOwned })
        }
        if list.journeys.isEmpty {
            TripsStartCards { sheet = $0 }
        }
        let upcoming = model.upcoming()
        if !upcoming.isEmpty {
            LazyVStack(alignment: .leading, spacing: Spacing.lg) {
                SectionHeader(title: "Upcoming")
                ForEach(Array(upcoming.enumerated()), id: \.element.id) { index, journey in
                    Button { open(TripsRoute(id: journey.id)) } label: { TripsJourneyCard(journey: journey, places: model.places) }
                        .buttonStyle(PressStyle())
                        .rise(delay: Motion.cascade(index))
                }
            }
        }
        FareWatchSection(model: model.fares)
        pastSection
    }

    @ViewBuilder private var pastSection: some View {
        let past = model.past()
        if !past.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                TripsDisclosureHeader(title: "Past trips", detail: "\(past.count)", isOpen: $showPast)
                if showPast {
                    VStack(spacing: 0) {
                        ForEach(past) { journey in
                            Button { open(TripsRoute(id: journey.id)) } label: { pastRow(journey) }.buttonStyle(RowPressStyle())
                            if journey.id != past.last?.id { Hairline().padding(.leading, Sizes.cardPadding) }
                        }
                    }
                    .card(padding: 0)
                    .transition(.unfold)
                }
            }
            .clipped()
        }
    }

    private func pastRow(_ journey: JourneyWithItems) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(journey.journey.title).textStyle(.row).foregroundStyle(Color.ink)
            Text(DateText.tripRange(journey.journey.startDate, journey.journey.endDate))
                .textStyle(.caption).monospacedDigit().foregroundStyle(Color.mute)
        }
        .multilineTextAlignment(.leading)
        .padding(.horizontal, Sizes.cardPadding)
        .padding(.vertical, Spacing.md)
        .frame(maxWidth: .infinity, minHeight: Sizes.minTap, alignment: .leading)
        .contentShape(Rectangle())
    }

    @ViewBuilder private func sheetView(_ which: TripsHomeSheet) -> some View {
        switch which {
        case .newTrip:
            TripFormSheet(mode: .create(model.app.aiStatus.defaultProvider?.displayName)) { form in
                let id = try await model.create(form)
                open(TripsRoute(id: id, tab: form.wantsDraft && model.app.aiStatus.anyConnected ? .itinerary : .overview,
                                draftWishes: form.wantsDraft && model.app.aiStatus.anyConnected ? form.wishes : nil))
            }
        case .email: TripsForwardingSheet(app: model.app)
        case .flint: TripsFlintSheet(app: model.app)
        case .wanderlog:
            TripsWanderlogSheet(app: model.app) { imported in
                model.notice = "Imported \(plural(imported, "trip")) from Wanderlog."
                Task { await model.load() }
            }
        }
    }
}
