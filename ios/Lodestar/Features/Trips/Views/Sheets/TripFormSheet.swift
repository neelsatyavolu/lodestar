import SwiftUI

/// "Plan a trip" and "Edit" (`forms.tsx`).
struct TripFormSheet: View {
    enum Mode {
        /// The connected AI's name, when one is connected.
        case create(String?)
        case edit(Journey)
    }

    let mode: Mode
    /// Throws an `APIError` to show; the sheet closes on success.
    let submit: (TripsTripForm) async throws -> Void

    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var form = TripsTripForm()
    @State private var busy = false
    @State private var error: String?

    private var isCreate: Bool { if case .create = mode { true } else { false } }
    private var aiName: String? { if case .create(let name) = mode { name } else { nil } }

    var body: some View {
        SheetScaffold(title: isCreate ? "Plan a trip" : "Edit trip") {
            if !isCreate {
                LodestarField(label: "Name", text: $form.title, placeholder: "Lisbon, Nov 2026")
            }
            LodestarField(label: "Where", text: $form.destination, placeholder: "Lisbon", contentType: .addressCity, submitLabel: .next, autofocus: isCreate)
            dates
            Stepper(value: $form.travelers, in: 1...30) {
                Text(TripsText.travellers(form.travelers) ?? "").textStyle(.bodyLG).monospacedDigit().foregroundStyle(Color.ink)
            }
            MenuField(label: "Kind of trip", selection: $form.tripType, options: [nil] + TripType.knownCases.map(Optional.some)) {
                $0?.label ?? "Not set"
            }
            if let aiName, isCreate { aiSection(aiName) }
        } footer: {
            if let error { InlineError(message: error) }
            Button(submitTitle, action: save).buttonStyle(.lodestar(.primary, fullWidth: true, isLoading: busy)).disabled(busy)
        }
        .onAppear(perform: prefill)
    }

    private var submitTitle: String {
        guard isCreate else { return "Save" }
        return form.wantsDraft && aiName != nil && form.startDate != nil ? "Create and draft" : "Create"
    }

    /// The end follows the start until it's picked; without dates the trip is only an idea.
    private var dates: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack(spacing: Spacing.sm) {
                DateField(label: "Starts", date: form.startDate, placeholder: "Not set") { day in
                    form.startDate = day
                    if let end = form.endDate, end < day { form.endDate = day }
                }
                DateField(label: "Ends", date: form.endDate, placeholder: "Not set", minimum: form.startDate) { day in
                    form.endDate = day
                    form.startDate = form.startDate ?? day
                }
            }
            if form.startDate != nil {
                Button("Clear dates") {
                    form.startDate = nil
                    form.endDate = nil
                }
                .buttonStyle(.lodestar(.quiet, small: true))
            }
        }
        .motion(value: form.startDate)
    }

    private func aiSection(_ name: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            TripsToggleRow(title: "Draft it with \(name)", isOn: $form.draftWithAI)
            if form.draftWithAI {
                LodestarField(label: "Anything it should know?", text: $form.wishes,
                              placeholder: "Slow mornings, one big dinner, no museums",
                              hint: form.startDate != nil ? nil : "Add dates so it can plan each day.")
            }
        }
    }

    private func prefill() {
        guard case .edit(let journey) = mode, form.destination.isEmpty, form.title.isEmpty else { return }
        form = TripsTripForm(editing: journey)
    }

    private func save() {
        if let problem = form.validate(requireDestination: isCreate) {
            error = problem
            return
        }
        busy = true
        error = nil
        Task {
            do {
                try await submit(form)
                dismiss()
            } catch let problem as TripsProblem {
                self.error = problem.message
            } catch {
                self.error = app.handle(error)
            }
            busy = false
        }
    }
}
