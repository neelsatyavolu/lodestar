import SwiftUI

/// Sheets the trip page opens.
enum TripsTripSheet: Identifiable, Hashable {
    case edit
    case share
    case addItem(TripsAddItemForm.Choice, LocalDate)
    case addPlace(LocalDate)
    case place(String)
    case map
    case note(String?)
    case markBooked(String)
    case editStop(String)
    case web(URL)

    var id: String {
        switch self {
        case .edit: "edit"
        case .share: "share"
        case .addItem(let c, let d): "add-\(c.rawValue)-\(d.string)"
        case .addPlace(let d): "place-add-\(d.string)"
        case .place(let id): "place-\(id)"
        case .map: "map"
        case .note(let id): "note-\(id ?? "new")"
        case .markBooked(let id): "booked-\(id)"
        case .editStop(let id): "edit-stop-\(id)"
        case .web(let url): "web-\(url.absoluteString)"
        }
    }
}

/// The trip page (`journey-detail.tsx`): cover, tabs, and the sheets they open.
struct TripDetailScreen: View {
    @State private var model: TripDetailModel
    @State private var sheet: TripsTripSheet?
    @State private var confirmDelete = false
    @State private var confirmLeave = false
    @State private var coverHeight: CGFloat = .infinity
    @State private var isPastCover = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.isTabShowing) private var isTabShowing
    private let route: TripsRoute

    init(app: AppState, journey: JourneyWithItems, route: TripsRoute, onChange: @escaping (TripDetail?) -> Void) {
        let model = TripDetailModel(app: app, journey: journey, openTab: route.tab)
        model.onChange = onChange
        _model = State(initialValue: model)
        self.route = route
    }

    var body: some View {
        ScrollViewReader { proxy in
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0, pinnedViews: .sectionHeaders) {
                TripCoverView(model: model) { confirmLeave = true }
                    .padding(.horizontal, Spacing.gutter)
                    .padding(.top, Spacing.xs)
                    .padding(.bottom, Spacing.md)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { coverHeight = $0 }
                Section {
                    page.scrollAnchor("tabs")
                } header: {
                    TripTabBar(model: model)
                }
            }
        }
        .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > coverHeight } action: { _, past in isPastCover = past }
        // A new tab starts at its top, unless the cover is still in view.
        .onChange(of: model.tab) {
            if isPastCover { proxy.scrollTo("tabs", anchor: .top) }
        }
        #if DEBUG
        // `-LodestarScrollTo tabs|<item id>|<YYYY-MM-DD>` scrolls the page once loaded, for simulator screenshots.
        .task(id: model.hasFullTrip) {
            guard model.hasFullTrip, let target = UserDefaults.standard.string(forKey: "LodestarScrollTo") else { return }
            try? await Task.sleep(for: .milliseconds(600))
            proxy.scrollTo(target, anchor: .top)
        }
        #endif
        // During the trip, opening the itinerary lands on what's on now (or today's heading).
        .task(id: model.tab) {
            guard model.tab == .itinerary else { return }
            await jumpToNow(proxy)
        }
        }
        .canvasBackground()
        .pageBar("Trips") { actions }
        .refreshable { await model.reload() }
        // Live flight status for the Flights tab and the itinerary's flight cards alike.
        .task(id: "\(isTabShowing)|\(flightSignature)") { if isTabShowing { await model.pollFlights() } }
        .task {
            // Once per screen: coming back from a pushed page keeps what's here (pull to refresh reloads).
            guard !model.hasFullTrip else { return }
            await model.load()
            if let wishes = route.draftWishes, model.drafter.parts.isEmpty {
                await model.draftEverything(wishes: wishes)
            }
        }
        .sheet(item: $sheet) { which in
            TripSheetContent(model: model, sheet: which, present: present)
        }
        .confirmationDialog("Delete \(model.journey.title)?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete trip", role: .destructive) {
                Task { if await model.delete() { dismiss() } }
            }
        } message: {
            Text("Everything in it goes too: the itinerary, checklist, notes and budget.")
        }
        .confirmationDialog("Leave \(model.journey.title)?", isPresented: $confirmLeave, titleVisibility: .visible) {
            Button("Leave trip", role: .destructive) {
                Task { if await model.leave() { dismiss() } }
            }
        } message: {
            Text("You'll lose access until \(model.journey.access?.owner.isEmpty == false ? model.journey.access!.owner : "the owner") invites you again.")
        }
        .onChange(of: model.isDeleted) { _, gone in if gone && model.loadError != nil { dismiss() } }
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: Spacing.xl) {
            if let line = model.drafter.runningLine { LoadingStateView(message: line) }
            if model.drafter.isFullDraft || model.drafter.parts.count == 5 {
                TripsDraftProgress(runner: model.drafter) { part in Task { await model.draft(part) } }
            }
            TripsMessages(error: model.error ?? model.loadError, notice: model.notice)
            ZStack(alignment: .top) {
                tabContent
                    .id(model.tab)
                    .transition(.dissolve)
            }
        }
        .padding(.horizontal, Spacing.gutter)
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.xxxl)
    }

    /// Editing is anyone's who can change the trip; sharing and deleting are the owner's alone.
    @ViewBuilder private var actions: some View {
        let j = model.journey
        if j.isOwned {
            Button { present(.share) } label: {
                Label(j.shareToken == nil ? "Share" : "Shared", systemImage: "square.and.arrow.up")
            }
            .buttonStyle(.lodestar(.ghost, small: true))
        }
        if j.canEdit {
            Menu {
                Button { present(.edit) } label: { Label("Edit trip", systemImage: "pencil") }
                if j.isOwned {
                    Button(role: .destructive) { confirmDelete = true } label: { Label("Delete trip", systemImage: "trash") }
                }
            } label: {
                IconGlyph(systemName: "ellipsis")
            }
            .accessibilityLabel("Trip actions")
        }
    }

    private var flightSignature: String {
        model.trip.items.filter { $0.kind == .flight }
            .map { "\($0.id):\($0.startDate.string):\($0.details.flightNumber ?? $0.title)" }.joined(separator: "|")
    }

    /// Today's stop on now (or next), else today's heading; nothing outside the trip's days.
    private func jumpToNow(_ proxy: ScrollViewProxy) async {
        let today = LocalDate.today()
        guard model.days.contains(today) else { return }
        // Let the tab lay out first, so the anchors exist.
        try? await Task.sleep(for: .milliseconds(350))
        guard !Task.isCancelled else { return }
        let now = Calendar.current.dateComponents([.hour, .minute], from: .now)
        let clock = String(format: "%02d:%02d", now.hour ?? 0, now.minute ?? 0)
        withMotion {
            proxy.scrollTo(today.string, anchor: .top)
            // A stop folded into a flight's card has no anchor of its own; the day heading stays.
            if let id = TripsPlan.nowStop(model.trip.items, date: today, clock: clock) {
                proxy.scrollTo(TripsPlan.scrollID(id), anchor: .top)
            }
        }
    }

    private func present(_ next: TripsTripSheet) {
        sheet = next
    }

    /// The checklist, notes and costs come with the full trip, not the list row: until it loads,
    /// these tabs would claim to be empty (and offer to draft what's already there).
    @ViewBuilder private func fullTrip(@ViewBuilder _ content: () -> some View) -> some View {
        if model.hasFullTrip {
            content()
        } else if let problem = model.loadError {
            ErrorStateView(message: problem, retry: { Task { await model.load() } })
        } else {
            LoadingStateView(message: "Loading…")
        }
    }

    @ViewBuilder private var tabContent: some View {
        // A tab a view-only member can't see (from a deep link or the overview) falls back to Overview.
        switch model.visibleTabs.contains(model.tab) ? model.tab : .overview {
        case .overview: TripOverviewTab(model: model, present: present)
        case .itinerary: TripItineraryTab(model: model, present: present)
        case .flights: TripFlightsTab(model: model, present: present)
        case .hotels: TripHotelsTab(model: model, present: present)
        case .book: TripToBookTab(model: model, present: present)
        case .bookings: TripBookingsTab(model: model, present: present)
        case .budget: fullTrip { TripBudgetTab(model: model) }
        case .checklist: fullTrip { TripChecklistTab(model: model) }
        case .packing: fullTrip { TripPackingTab(model: model) }
        }
    }
}

/// The tab strip with the web's badges: the highlight glides to the chosen tab and the strip follows it.
struct TripTabBar: View {
    let model: TripDetailModel
    @Namespace private var glide

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 0) {
                    ForEach(model.visibleTabs) { tab in
                        button(tab).id(tab)
                    }
                }
                .padding(.horizontal, Spacing.gutter)
            }
            .padding(.vertical, Spacing.xs)
            .background(Color.canvas)
            .onChange(of: model.tab, initial: true) { _, tab in
                withMotion { proxy.scrollTo(tab, anchor: .center) }
            }
        }
    }

    private func button(_ tab: TripsTab) -> some View {
        let isOn = model.tab == tab
        return Button { withMotion { model.tab = tab } } label: {
            Text(title(tab))
                .textStyle(.chip)
                .fontWeight(.medium)
                .monospacedDigit()
                .foregroundStyle(isOn ? Color.primaryOn : Color.mute)
                .padding(.horizontal, 14)
                .frame(minHeight: Sizes.chip)
                .background {
                    if isOn { Capsule().fill(Color.primaryFill).matchedGeometryEffect(id: "on", in: glide) }
                }
                .frame(minHeight: Sizes.minTap)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func title(_ tab: TripsTab) -> String {
        switch tab {
        case .book:
            let n = model.toBook.count
            return n > 0 ? "\(tab.label) \(n)" : tab.label
        case .checklist:
            return ratio(tab, model.trip.tasks.filter { !$0.isPacking })
        case .packing:
            return ratio(tab, model.trip.tasks.filter(\.isPacking))
        default:
            return tab.label
        }
    }

    private func ratio(_ tab: TripsTab, _ tasks: [TripTask]) -> String {
        tasks.isEmpty ? tab.label : "\(tab.label) \(tasks.filter(\.done).count)/\(tasks.count)"
    }
}

/// Five segments for the full draft: done = ink, running = pulsing, failed = red with retry.
struct TripsDraftProgress: View {
    let runner: TripsDraftRunner
    let retry: (PlanPart) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            segments
            let failed = PlanPart.draftOrder.filter { runner.parts[$0] == .failed }
            if !runner.isBusy && !failed.isEmpty {
                FlowLayout(spacing: Spacing.sm) {
                    ForEach(failed, id: \.self) { part in
                        Button("Retry \(part.draftLabel.lowercased())") { retry(part) }.buttonStyle(.lodestar(.ghost, small: true))
                    }
                }
            }
        }
    }

    private var segments: some View {
        HStack(spacing: Spacing.xs) {
            ForEach(PlanPart.draftOrder, id: \.self) { part in
                let state = runner.parts[part] ?? .waiting
                TripsDraftSegment(fill: color(state), isRunning: state == .running)
                    .accessibilityElement()
                    .accessibilityLabel("\(part.draftLabel): \(label(state))")
            }
        }
        .motion(Motion.fast, value: runner.parts)
    }

    private func color(_ s: TripsDraftRunner.PartState) -> Color {
        switch s {
        case .done: .ink
        case .running: .accent
        case .failed: .danger
        case .waiting: .hairlineStrong
        }
    }

    private func label(_ s: TripsDraftRunner.PartState) -> String {
        switch s {
        case .done: "done"
        case .running: "running"
        case .failed: "failed"
        case .waiting: "waiting"
        }
    }
}

private struct TripsDraftSegment: View {
    let fill: Color
    let isRunning: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Capsule().fill(fill).frame(height: 4)
            .phaseAnimator(isRunning && !reduceMotion ? [1, 0.35] : [1]) { content, opacity in
                content.opacity(opacity)
            } animation: { _ in Motion.ease(0.8) }
    }
}

/// The height a pinned tab strip covers at the top of the trip page.
private let tabStripHeight: CGFloat = 56

extension View {
    /// Where `scrollTo(id, anchor: .top)` stops: above the view by what the pinned tab strip covers.
    func scrollAnchor(_ id: String, clearing: CGFloat? = nil) -> some View {
        background(alignment: .top) {
            Color.clear.frame(height: 1).alignmentGuide(.top) { _ in clearing ?? tabStripHeight }.id(id)
        }
    }
}
