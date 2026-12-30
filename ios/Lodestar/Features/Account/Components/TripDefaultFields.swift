import SwiftUI

/// Cabin, Stops, Travellers and Checked bags, bound to a draft.
struct TripDefaultFields: View {
    enum Field { case cabin, stops, adults, bags }

    let draft: PreferencesDraft
    let fields: [Field]

    var body: some View {
        Grid(horizontalSpacing: Spacing.md, verticalSpacing: Spacing.lg) {
            ForEach(Array(stride(from: 0, to: fields.count, by: 2)), id: \.self) { start in
                GridRow {
                    field(fields[start])
                    if start + 1 < fields.count { field(fields[start + 1]) }
                }
            }
        }
    }

    @ViewBuilder private func field(_ field: Field) -> some View {
        switch field {
        case .cabin:
            MenuField(label: "Cabin", selection: binding(\.cabin), options: Cabin.knownCases, title: \.label)
        case .stops:
            MenuField(label: "Stops", selection: binding(\.stops), options: MaxStops.knownCases, title: \.label)
        case .adults:
            MenuField(label: "Travellers", selection: binding(\.adults),
                      options: PreferenceRules.adultChoices, title: PreferenceRules.adultsLabel)
        case .bags:
            MenuField(label: "Checked bags", selection: binding(\.bags),
                      options: PreferenceRules.bagChoices, title: PreferenceRules.bagsLabel)
        }
    }

    private func binding<T>(_ keyPath: WritableKeyPath<Preferences, T>) -> Binding<T> {
        let draft = draft
        return Binding(get: { draft.value[keyPath: keyPath] }, set: { newValue in draft.update { $0[keyPath: keyPath] = newValue } })
    }
}
