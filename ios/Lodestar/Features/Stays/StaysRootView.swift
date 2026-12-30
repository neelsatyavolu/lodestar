import SwiftUI

/// The Stays tab: hotel search over Google Hotels with every seller's price checked.
/// Works signed in or out (the Stays routes need no account).
struct StaysRootView: View {
    @Environment(AppState.self) private var app
    @State private var model: StaysSearchModel?
    @State private var path: [StaysDetailRoute] = []

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if let model {
                    StaysScreen(model: model)
                } else {
                    Color.canvas
                }
            }
            .canvasBackground()
            .toolbar(.hidden, for: .navigationBar)
        }
        .onChange(of: app.tabReselections) { if app.selectedTab == .stays { path = [] } }
        .onAppear { if model == nil { model = makeModel() } }
    }

    private func makeModel() -> StaysSearchModel {
        let app = app
        return StaysSearchModel(
            service: StaysAPIService(api: app.api),
            errorText: { error, fallback in
                guard let message = app.handle(error) else { return nil }
                return error is APIError ? message : fallback
            }
        )
    }
}

/// Hero (before the first search), form, then results.
private struct StaysScreen: View {
    let model: StaysSearchModel
    @Environment(AppState.self) private var app
    /// The form is open again over results; otherwise they show what was searched.
    @State private var isEditing = false
    private static let top = "top"

    private var showsForm: Bool { model.results == nil || isEditing }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.xl) {
                    searchArea
                    if let error = model.searchError {
                        InlineError(message: error)
                            .card()
                    }
                    content
                }
                .padding(.horizontal, Spacing.gutter)
                .padding(.top, Spacing.screenTop)
                .padding(.bottom, Spacing.xxxl)
                .motion(value: showsForm)
                .motion(value: model.results?.id)
                .id(Self.top)
            }
            // The form folds away when results land; without this they'd open partway down.
            .onChange(of: model.results?.id) { _, id in
                if id != nil { withMotion { proxy.scrollTo(Self.top, anchor: .top) } }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .statusBarPlane()
        .onChange(of: model.isSearching) { _, busy in if busy { isEditing = false } }
        .navigationDestination(for: StaysDetailRoute.self) { route in
            if let hotel = model.results?.hotels.first(where: { $0.key == route.hotelKey }),
               model.results?.id == route.resultsID {
                StayDetailView(model: model, hotel: hotel, trustedOnly: app.trustedOnly)
            } else {
                EmptyStateView(title: "This stay is from an older search.")
                    .padding(Spacing.gutter)
            }
        }
    }

    @ViewBuilder private var searchArea: some View {
        if model.results == nil {
            VStack(alignment: .leading, spacing: Spacing.lg) {
                HeroTitle(title: StaysCopy.hero, paragraph: StaysCopy.heroBody)
                BearingLine(from: model.form.city, to: model.form.city, isBusy: model.isSearching, marks: nightMarks)
            }
            .rise()
        }
        if showsForm {
            StaysFormView(model: model).transition(.opacity)
        } else if let query = model.results?.query {
            // What these results answer, which the form may have moved on from.
            SearchSummary(title: query.city, detail: StaysCopy.dates(query)) { isEditing = true }
                .transition(.opacity)
            if model.isSearching { BearingProgress(label: "Searching again…") }
        }
    }

    /// A dot on the line for each morning of the stay, up to eight.
    private var nightMarks: Int {
        min(max(model.form.checkin.days(to: model.form.checkout) - 1, 0), 8)
    }

    @ViewBuilder private var content: some View {
        if let results = model.results {
            StaysResultsView(model: model, results: results)
        } else if model.isSearching {
            SkeletonList(count: 4, height: 118)
        }
    }
}

/// Navigation value for a hotel of one result set.
struct StaysDetailRoute: Hashable {
    let resultsID: Int
    let hotelKey: String
}
