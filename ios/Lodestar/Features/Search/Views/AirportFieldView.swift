import SwiftUI

/// A From/To field: up to 4 codes as chips, with airport and metro suggestions as you type.
/// Return on exactly three letters adds that code; the chip's x removes it.
struct AirportFieldView: View {
    let label: String
    @Binding var codes: [String]
    var placeholder = "City or airport"

    @Environment(AppState.self) private var app
    @State private var text = ""
    @State private var lookup: AirportLookup?
    @FocusState private var focused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FieldCell(label: label, isFocused: focused) { inputRow }
                .onTapGesture { focused = true }
                .anchorPreference(key: AirportFieldBounds.self, value: .bounds) { [$0] }
            if let suggestions {
                suggestionList(suggestions).transition(.unfold)
            }
        }
        .clipped()
        .motion(value: suggestions?.map(\.id))
        .onAppear { if lookup == nil { lookup = AirportLookup(api: app.api) } }
    }

    private var suggestions: [AirportSuggestion]? {
        guard focused, !text.isEmpty, let found = lookup?.suggestions, !found.isEmpty else { return nil }
        return found
    }

    private var inputRow: some View {
        FlowLayout(spacing: Spacing.sm, lineSpacing: Spacing.xs) {
            ForEach(codes, id: \.self) { code in chip(code).transition(.scale(scale: 0.95).combined(with: .opacity)) }
            if codes.count < SearchForm.maxCodesPerField {
                TextField(label, text: $text, prompt: Text(codes.isEmpty ? placeholder : "Add another").foregroundStyle(Color.mute))
                    .font(TextStyle.bodyLG.font)
                    .foregroundStyle(Color.ink)
                    .tint(Color.accent)
                    .textInputAutocapitalization(.words)
                    .autocorrectionDisabled()
                    .submitLabel(.done)
                    .focused($focused)
                    .frame(minWidth: codes.isEmpty ? 180 : 110, minHeight: 30)
                    .onChange(of: text) { _, new in lookup?.update(text: new) }
                    .onSubmit(addTyped)
            }
        }
        // Clear of the swap button on the field's edge.
        .padding(.trailing, 44)
        .motion(value: codes)
    }

    private func chip(_ code: String) -> some View {
        HStack(spacing: Spacing.xxs) {
            Text(code).textStyle(.row).fontWeight(.semibold).foregroundStyle(Color.ink)
            Button {
                codes = codes.filter { $0 != code }
            } label: {
                Image(systemName: "xmark").font(.system(size: 10, weight: .semibold)).foregroundStyle(Color.mute)
                    .frame(width: 26, height: 30)
                    .contentShape(Rectangle().inset(by: -7))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Remove \(code)")
        }
        .padding(.leading, 10)
        .frame(minHeight: 30)
        .background(Color.elevated, in: RoundedRectangle(cornerRadius: Radius.small))
    }

    private func suggestionList(_ suggestions: [AirportSuggestion]) -> some View {
        VStack(spacing: 0) {
            ForEach(suggestions) { s in
                Button { add(s.code) } label: {
                    HStack(spacing: Spacing.md) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(s.label).textStyle(.row).foregroundStyle(Color.ink)
                            Text(s.detail).textStyle(.caption).foregroundStyle(Color.mute).lineLimit(1)
                        }
                        Spacer(minLength: 0)
                        Text(s.code).textStyle(.row).fontWeight(.semibold).foregroundStyle(Color.mute)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .contentShape(Rectangle())
                }
                .buttonStyle(RowPressStyle())
            }
        }
        .padding(.vertical, Spacing.xs)
    }

    private func add(_ code: String) {
        codes = AirportLookup.adding(code, to: codes)
        text = ""
        lookup?.clear()
    }

    private func addTyped() {
        if let first = lookup?.suggestions.first, lookup?.currentText == text {
            add(first.code)
        } else if let code = AirportLookup.typedCode(text) {
            add(code)
        }
    }
}

/// Where the fields are, so the form can set its swap button between them.
struct AirportFieldBounds: PreferenceKey {
    static let defaultValue: [Anchor<CGRect>] = []

    static func reduce(value: inout [Anchor<CGRect>], nextValue: () -> [Anchor<CGRect>]) {
        value += nextValue()
    }
}
