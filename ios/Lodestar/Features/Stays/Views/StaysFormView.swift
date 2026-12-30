import SwiftUI

/// Where, check in, check out, guests, Search. Matches the web form's limits and defaults.
struct StaysFormView: View {
    let model: StaysSearchModel
    @FocusState private var isTypingPlace: Bool

    var body: some View {
        let form = model.form
        VStack(alignment: .leading, spacing: Spacing.sm) {
            FieldCell(label: "Where", isFocused: isTypingPlace) { place }
                .onTapGesture { isTypingPlace = true }
            HStack(spacing: Spacing.sm) {
                DateField(label: "Check in", date: form.checkin, minimum: model.todayDate) { day in
                    model.update { $0.with(checkin: day) }
                }
                DateField(label: "Check out", date: form.checkout, minimum: form.checkin.adding(days: 1)) { day in
                    model.update { $0.with(checkout: day) }
                }
            }
            MenuPill(title: "Guests", options: (1...StaysForm.maxAdults).map { ($0, plural($0, "adult")) },
                     selection: Binding(get: { model.form.adults }, set: { n in model.update { $0.with(adults: n) } }))
            if let error = form.lengthError { InlineError(message: error) }
            Button { dismissKeyboard(); model.submit() } label: {
                Label(model.isSearching ? "Searching…" : "Search stays", systemImage: "magnifyingglass")
            }
            .buttonStyle(.lodestar(.primary, fullWidth: true))
            .disabled(!model.canSearch || model.isSearching)
        }
        .card()
    }

    private var place: some View {
        TextField("Where", text: Binding(get: { model.form.city }, set: { value in model.update { $0.with(city: value) } }),
                  prompt: Text("City or neighborhood").foregroundStyle(Color.mute))
            .font(TextStyle.bodyLG.font)
            .foregroundStyle(Color.ink)
            .tint(Color.accent)
            .textContentType(.addressCity)
            .textInputAutocapitalization(.words)
            .submitLabel(.search)
            .focused($isTypingPlace)
            .onSubmit { dismissKeyboard(); model.submit() }
    }
}
