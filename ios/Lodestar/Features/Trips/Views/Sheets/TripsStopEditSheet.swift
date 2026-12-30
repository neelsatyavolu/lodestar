import SwiftUI

/// "Edit" on a stop (`StopEditor` in `stop-card.tsx`): its title and note, PATCHed together.
struct TripsStopEditSheet: View {
    let model: TripDetailModel
    let item: TripItem
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var note = ""
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        SheetScaffold(title: "Edit stop") {
            LodestarField(label: "Title", text: $title, submitLabel: .next)
            NoteField(label: "Note", text: $note, placeholder: "What to order, who's coming, how to get there")
        } footer: {
            if let error { InlineError(message: error) }
            Button("Save", action: save).buttonStyle(.lodestar(.primary, fullWidth: true, isLoading: busy)).disabled(busy)
        }
        .onAppear {
            title = item.title
            note = TripsStopEdit.startingNote(item)
        }
    }

    private func save() {
        guard let patch = TripsStopEdit.patch(item, title: String(title.prefix(160)), note: String(note.prefix(2000))) else {
            dismiss()
            return
        }
        busy = true
        Task {
            error = await model.patchItem(item.id, patch)
            busy = false
            if error == nil { dismiss() }
        }
    }
}
