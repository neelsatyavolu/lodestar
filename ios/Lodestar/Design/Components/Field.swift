import SwiftUI

/// A labelled text input: a well with an accent outline while focused.
struct LodestarField: View {
    let label: String
    @Binding var text: String
    var placeholder = ""
    var hint: String?
    var error: String?
    var mono = false
    var secure = false
    var contentType: UITextContentType?
    var keyboard: UIKeyboardType = .default
    var autocapitalization: TextInputAutocapitalization = .sentences
    var submitLabel: SubmitLabel = .done
    /// Ready to type as soon as it appears.
    var autofocus = false
    var onSubmit: () -> Void = {}

    @FocusState private var focused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            if !label.isEmpty { FieldLabel(label) }
            input
                .font(mono ? .custom(FontFace.mono.rawValue, size: 15, relativeTo: .body) : TextStyle.bodyLG.font)
                .foregroundStyle(Color.ink)
                .tint(Color.accent)
                .textContentType(contentType)
                .keyboardType(keyboard)
                .textInputAutocapitalization(autocapitalization)
                .autocorrectionDisabled(mono || secure || keyboard == .emailAddress)
                .submitLabel(submitLabel)
                .onSubmit(onSubmit)
                .focused($focused)
                .padding(.horizontal, 14)
                .frame(minHeight: Sizes.input)
                .well(isFocused: focused, isInvalid: error != nil)
                .contentShape(Rectangle())
                .onTapGesture { focused = true }
            if let error {
                InlineError(message: error)
            } else if let hint {
                Text(hint).textStyle(.caption).foregroundStyle(Color.mute)
            }
        }
        .onAppear { if autofocus { focused = true } }
    }

    @ViewBuilder private var input: some View {
        let prompt = Text(placeholder).foregroundStyle(Color.mute)
        if secure {
            SecureField(label, text: $text, prompt: prompt)
        } else {
            TextField(label, text: $text, prompt: prompt)
        }
    }
}

/// The name above a field.
struct FieldLabel: View {
    let text: String

    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text).textStyle(.label).foregroundStyle(Color.charcoal)
    }
}

/// A labelled multi-line input for notes.
struct NoteField: View {
    let label: String
    @Binding var text: String
    var placeholder = ""
    var minHeight: CGFloat = 160

    @FocusState private var focused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            FieldLabel(label)
            TextField(label, text: $text, prompt: Text(placeholder).foregroundStyle(Color.mute), axis: .vertical)
                .font(TextStyle.bodyLG.font)
                .foregroundStyle(Color.ink)
                .tint(Color.accent)
                .lineLimit(4...)
                .focused($focused)
                .padding(14)
                .frame(maxWidth: .infinity, minHeight: minHeight, alignment: .topLeading)
                .well(isFocused: focused)
                .contentShape(Rectangle())
                .onTapGesture { focused = true }
        }
    }
}

/// A form row that opens a menu of choices: its name, the chosen value and the arrows.
struct MenuField<Value: Hashable>: View {
    let label: String
    @Binding var selection: Value
    let options: [Value]
    let title: (Value) -> String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            FieldLabel(label)
            Menu {
                Picker(label, selection: $selection) {
                    ForEach(options, id: \.self) { Text(title($0)).tag($0) }
                }
            } label: {
                HStack {
                    Text(title(selection)).textStyle(.bodyLG).foregroundStyle(Color.ink).lineLimit(1)
                    Spacer(minLength: Spacing.sm)
                    Image(systemName: "chevron.up.chevron.down").font(.system(size: 12, weight: .medium)).foregroundStyle(Color.mute)
                }
                .padding(.horizontal, 14)
                .frame(minHeight: Sizes.input)
                .well()
                .contentShape(Rectangle())
            }
            .accessibilityLabel(label)
            .accessibilityValue(title(selection))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct WellModifier: ViewModifier {
    let isFocused: Bool
    let isInvalid: Bool

    func body(content: Content) -> some View {
        content
            .background(Color.deep, in: RoundedRectangle(cornerRadius: Radius.well))
            .overlay {
                RoundedRectangle(cornerRadius: Radius.well)
                    .strokeBorder(isInvalid ? Color.danger : isFocused ? Color.accent : Color.hairline,
                                  lineWidth: isFocused || isInvalid ? 1.5 : Sizes.hairline)
            }
            .motion(Motion.fast, value: isFocused)
            .motion(Motion.fast, value: isInvalid)
    }
}

extension View {
    /// The surface of an input.
    func well(isFocused: Bool = false, isInvalid: Bool = false) -> some View {
        modifier(WellModifier(isFocused: isFocused, isInvalid: isInvalid))
    }
}

/// Puts the keyboard away, so what a form asked for has the screen.
@MainActor func dismissKeyboard() {
    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
}
