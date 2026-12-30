import SwiftUI

/// The Plan tab. Keeps the type name `PlanRootView()` (RootView references it).
struct PlanRootView: View {
    @Environment(AppState.self) private var app
    @State private var model: PlanModel?

    var body: some View {
        Group {
            if let model {
                PlanScreen(model: model)
            } else {
                Color.canvas.ignoresSafeArea()
            }
        }
        .onAppear {
            if model == nil { model = PlanModel(service: .live(app.api), handle: { [app] in app.handle($0) }) }
        }
    }
}

private struct PlanScreen: View {
    @Bindable var model: PlanModel
    @Environment(AppState.self) private var app
    @State private var path: [Itinerary] = []

    private var inputs: PlanInputs {
        PlanInputs(status: app.aiStatus, preferences: app.preferences, flightForm: app.flightForm)
    }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: Spacing.xl) {
                        if !model.hasStarted {
                            HeroTitle(title: "Say the trip.\nGet the shortlist.", paragraph: PlanCopy.hero).rise()
                        }
                        ForEach(Array(model.turns.enumerated()), id: \.element.id) { index, turn in
                            if index > 0 { Hairline().padding(.vertical, Spacing.sm) }
                            turnView(turn, isLatest: index == model.turns.count - 1).id(turn.id)
                        }
                        PlanComposerView(model: model, inputs: inputs, onConnect: { app.present(.connectAI) })
                            .id(PlanCopy.composerAnchor)
                        if !model.hasStarted { examples }
                    }
                    .padding(.horizontal, Spacing.gutter)
                    .padding(.top, Spacing.screenTop)
                    .padding(.bottom, Spacing.xxxl)
                    .motion(value: model.turns.count)
                }
                .scrollDismissesKeyboard(.interactively)
                .statusBarPlane()
                .onChange(of: model.turns.last?.id) { _, id in
                    guard let id else { return }
                    withMotion { proxy.scrollTo(id, anchor: .top) }
                }
            }
            .canvasBackground()
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Itinerary.self) { it in
                ItineraryDetailView(itinerary: it, checks: model.checks, trustedOnly: app.trustedOnly)
            }
        }
        .onChange(of: app.tabReselections) { if app.selectedTab == .plan { path = [] } }
    }

    private func turnView(_ turn: PlanTurn, isLatest: Bool) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xl) {
            PlanTurnView(
                turn: turn,
                isLatest: isLatest,
                checks: model.checks,
                trustedOnly: app.trustedOnly,
                onFollowup: { model.run($0, inputs: inputs) }
            ) {
                if !turn.isRunning, turn.hasPicks {
                    TripSaveControl(
                        state: turn.save,
                        isSignedIn: app.isSignedIn,
                        onSave: { Task { await model.saveTrip(turn.id, preferences: app.preferences) } },
                        onSignIn: { app.present(.signIn) },
                        onOpen: { app.openSavedTrip(id: $0) }
                    )
                }
            }
            if isLatest, model.needsOrigin(homeAirports: app.preferences.homeAirports) {
                PlanOriginAskView { codes in await saveHome(codes) }
            }
        }
    }

    private var examples: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Or start from one of these").textStyle(.body).foregroundStyle(Color.mute)
            VStack(spacing: 0) {
                ForEach(PlanLogic.examples, id: \.self) { example in
                    Button { use(example) } label: {
                        HStack(spacing: Spacing.md) {
                            Text(example).textStyle(.body).foregroundStyle(Color.bodyText).multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                            Image(systemName: "arrow.up.left").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.stone)
                                .accessibilityHidden(true)
                        }
                        .padding(.horizontal, Sizes.cardPadding)
                        .padding(.vertical, 14)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(RowPressStyle())
                    if example != PlanLogic.examples.last { Hairline().padding(.leading, Sizes.cardPadding) }
                }
            }
            .card(padding: 0)
        }
        .rise(delay: Motion.stagger * 3)
    }

    /// Runs the example when an AI is connected; otherwise it waits in the message box.
    private func use(_ example: String) {
        if PlanLogic.provider(picked: model.pickedProvider, status: app.aiStatus) != nil {
            model.run(example, inputs: inputs)
        } else {
            model.prompt = example
        }
    }

    /// Writes home airports to preferences, then asks the same thing again in place.
    private func saveHome(_ codes: [String]) async -> String? {
        var prefs = app.preferences
        prefs.homeAirports = codes
        do {
            try await app.savePreferences(prefs)
        } catch {
            return error.userMessage
        }
        model.replanWithHome(codes, inputs: inputs)
        return nil
    }
}

enum PlanCopy {
    static let hero = "Your ChatGPT or Grok account plans several live searches at once, then lays out the best options with the reasons and the catches."
    static let composerAnchor = "plan-composer"
}
