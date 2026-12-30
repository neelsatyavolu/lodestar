import SwiftUI
import UIKit

/// "Copy" that turns into "Copied" for a moment.
struct TripsCopyButton: View {
    let text: String
    var label = "Copy"
    @State private var copied = false

    var body: some View {
        Button {
            UIPasteboard.general.string = text
            copied = true
            Task {
                try? await Task.sleep(for: .seconds(1.5))
                copied = false
            }
        } label: {
            Label(copied ? "Copied" : label, systemImage: copied ? "checkmark" : "doc.on.doc")
                .contentTransition(.symbolEffect(.replace))
        }
        .motion(Motion.fast, value: copied)
        .buttonStyle(.lodestar(.ghost, small: true))
        .sensoryFeedback(.success, trigger: copied) { _, new in new }
    }
}

/// The address/code box: mono text in a deep well with a copy button.
struct TripsCodeBox: View {
    let text: String

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Text(text)
                .textStyle(.code)
                .foregroundStyle(Color.ink)
                .textSelection(.enabled)
                .frame(maxWidth: .infinity, alignment: .leading)
            TripsCopyButton(text: text)
        }
        .padding(.leading, 14)
        .padding(.trailing, Spacing.sm)
        .padding(.vertical, Spacing.xs)
        .background(Color.deep, in: RoundedRectangle(cornerRadius: Radius.well))
    }
}

/// A row's tick with its tap area.
struct TripsCheckbox: View {
    let isOn: Bool
    let label: String
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Tick(isOn: isOn).frame(width: Sizes.minTap, height: Sizes.minTap).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .sensoryFeedback(.selection, trigger: isOn)
        .accessibilityLabel(label)
        .accessibilityValue(isOn ? "Done" : "Not done")
        .accessibilityAddTraits(.isToggle)
    }
}

/// A section's title that folds what's under it.
struct TripsDisclosureHeader: View {
    let title: String
    var detail: String?
    @Binding var isOpen: Bool

    var body: some View {
        Button { withMotion { isOpen.toggle() } } label: {
            HStack(spacing: Spacing.sm) {
                Text(title).textStyle(.section).foregroundStyle(Color.ink)
                if let detail { Text(detail).textStyle(.body).monospacedDigit().foregroundStyle(Color.mute) }
                Spacer(minLength: Spacing.sm)
                Image(systemName: "chevron.down").font(.system(size: 13, weight: .medium)).foregroundStyle(Color.mute)
                    .rotationEffect(.degrees(isOpen ? 180 : 0))
            }
            .frame(minHeight: Sizes.minTap)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(.isHeader)
        .accessibilityValue(isOpen ? "Shown" : "Hidden")
    }
}

extension TripsText.StatusPill.Dot {
    var tone: StatusDot.Tone {
        switch self {
        case .ok: .ok
        case .warn: .warn
        case .danger: .danger
        case .accent: .accent
        }
    }
}

extension TripsText.Tone {
    var color: Color { self == .danger ? .danger : .warn }
}

/// A trip item's status pill, if it has one.
struct TripsStatusPill: View {
    let item: TripItem

    var body: some View {
        if let pill = TripsText.statusPill(item, today: .today()) {
            Pill(text: pill.text, style: item.status == .suggested ? .accent : .neutral, dot: pill.dot.tone)
                .fixedSize()
        }
    }
}

/// A heading row with an optional trailing control, used inside tabs.
struct TripsSectionHead<Trailing: View>: View {
    let title: String
    var detail: String?
    @ViewBuilder var trailing: () -> Trailing

    var body: some View {
        HStack(spacing: Spacing.md) {
            SectionHeader(title: title, detail: detail)
            trailing()
        }
    }
}

extension TripsSectionHead where Trailing == EmptyView {
    init(title: String, detail: String? = nil) {
        self.init(title: title, detail: detail) { EmptyView() }
    }
}

/// Error and notice lines with a dismiss.
struct TripsMessages: View {
    let error: String?
    let notice: String?

    var body: some View {
        if let error { InlineError(message: error) }
        if let notice { InlineNotice(message: notice) }
    }
}

/// An optional day on one line: its name, then the day (or a way to set one) and "Clear".
struct TripsOptionalDateField: View {
    let label: String
    @Binding var date: LocalDate?
    var placeholder = "Set a date"
    var minimum: LocalDate?
    var maximum: LocalDate?
    var fallback: LocalDate = .today()

    @State private var isPicking = false

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Text(label).textStyle(.body).foregroundStyle(Color.bodyText)
            Spacer(minLength: Spacing.sm)
            if date != nil {
                Button("Clear") { date = nil }
                    .buttonStyle(.lodestar(.quiet, small: true))
                    .accessibilityLabel("Clear \(label)")
            }
            Button(date.map(DateText.short) ?? placeholder) { isPicking = true }
                .buttonStyle(.lodestar(.ghost, small: true))
                .monospacedDigit()
                .accessibilityLabel("\(label): \(date.map(DateText.long) ?? "not set")")
        }
        .sheet(isPresented: $isPicking) {
            CalendarSheet(title: label, start: date ?? fallback, minimum: minimum, maximum: maximum) { day in
                date = day
                isPicking = false
            }
        }
    }
}

/// A switch on a form row.
struct TripsToggleRow: View {
    let title: String
    @Binding var isOn: Bool

    var body: some View {
        Toggle(title, isOn: $isOn).textStyle(.bodyLG).foregroundStyle(Color.ink).tint(Color.accent)
            .frame(minHeight: Sizes.minTap)
    }
}

/// "HH:MM" <-> Date for time pickers.
enum TripsClock {
    static func date(from hhmm: String?) -> Date {
        let parts = (hhmm ?? "12:00").split(separator: ":").compactMap { Int($0) }
        let h = parts.first ?? 12
        let m = parts.count > 1 ? parts[1] : 0
        return Calendar.current.date(bySettingHour: h, minute: m, second: 0, of: .now) ?? .now
    }

    static func hhmm(from date: Date) -> String {
        let c = Calendar.current.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
    }
}
