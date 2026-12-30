import SwiftUI

/// A cell of a search form: a well with its label inside and the value under it.
struct FieldCell<Content: View>: View {
    let label: String
    var isFocused = false
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label).textStyle(.caption).foregroundStyle(Color.mute)
            content()
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
        .frame(maxWidth: .infinity, minHeight: 64, alignment: .leading)
        .well(isFocused: isFocused)
        .contentShape(Rectangle())
    }
}

/// A day, picked from a calendar that rises from the bottom.
struct DateField: View {
    let label: String
    let date: LocalDate?
    var placeholder = "Pick a day"
    var minimum: LocalDate?
    var maximum: LocalDate?
    let onPick: (LocalDate) -> Void

    @State private var isPicking = false

    var body: some View {
        Button { isPicking = true } label: {
            FieldCell(label: label) {
                Text(date.map(DateText.short) ?? placeholder)
                    .textStyle(.bodyLG)
                    .monospacedDigit()
                    .foregroundStyle(date == nil ? Color.mute : Color.ink)
                    .contentTransition(.numericText())
                    .motion(value: date)
            }
        }
        .buttonStyle(PressStyle())
        .accessibilityLabel(label)
        .accessibilityValue(date.map(DateText.long) ?? placeholder)
        .sheet(isPresented: $isPicking) {
            CalendarSheet(title: label, start: date ?? minimum ?? .today(), minimum: minimum, maximum: maximum) { day in
                onPick(day)
                isPicking = false
            }
        }
    }
}

/// A month to pick one day from. Picking closes it; Done takes the day already marked.
struct CalendarSheet: View {
    let title: String
    let minimum: LocalDate?
    let maximum: LocalDate?
    let onPick: (LocalDate) -> Void
    @State private var picked: Date

    init(title: String, start: LocalDate, minimum: LocalDate?, maximum: LocalDate?, onPick: @escaping (LocalDate) -> Void) {
        self.title = title
        self.minimum = minimum
        self.maximum = maximum
        self.onPick = onPick
        _picked = State(initialValue: start.pickerDate)
    }

    private var range: ClosedRange<Date> {
        let low = minimum?.pickerDate ?? .distantPast
        return low...max(low, maximum?.pickerDate ?? .distantFuture)
    }

    var body: some View {
        SheetScaffold(title: title) {
            DatePicker(title, selection: $picked, in: range, displayedComponents: .date)
                .datePickerStyle(.graphical)
                .labelsHidden()
                .tint(Color.accent)
                .onChange(of: picked) { _, day in onPick(LocalDate(localDayOf: day)) }
        } footer: {
            Button("Done") { onPick(LocalDate(localDayOf: picked)) }.buttonStyle(.lodestar(.primary, fullWidth: true))
        }
        .presentationDetents([.height(540), .large])
    }
}

/// What was searched, once there are results: tap it to change the search.
struct SearchSummary: View {
    let title: String
    let detail: String
    let onEdit: () -> Void

    var body: some View {
        Button(action: onEdit) {
            HStack(spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).textStyle(.headline).foregroundStyle(Color.ink)
                    Text(detail.replacingOccurrences(of: " · ", with: "\u{00A0}· ")).textStyle(.caption).foregroundStyle(Color.mute)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: Spacing.sm)
                Text("Change").textStyle(.buttonSmall).foregroundStyle(Color.ink)
                    .padding(.horizontal, 14)
                    .frame(minHeight: Sizes.buttonSmall)
                    .background(Color.elevated, in: RoundedRectangle(cornerRadius: Radius.control))
            }
            .card()
        }
        .buttonStyle(PressStyle())
        .accessibilityHint("Opens the search form")
    }
}
