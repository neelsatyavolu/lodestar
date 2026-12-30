import SwiftUI

/// Checklist (`ChecklistTab` in `checklist-tab.tsx`). Packing items live on their own tab.
struct TripChecklistTab: View {
    let model: TripDetailModel

    @State private var section = "Before you go"

    var body: some View {
        let tasks = model.trip.tasks.filter { !$0.isPacking }
        let done = tasks.filter(\.done).count
        let sections = Self.sections(tasks)
        VStack(alignment: .leading, spacing: Spacing.xl) {
            SectionHeader(title: "Checklist", detail: tasks.isEmpty ? nil : "\(done) of \(tasks.count) done")
            if !tasks.isEmpty {
                TripsListProgress(done: done, total: tasks.count)
            }
            if tasks.isEmpty {
                EmptyStateView(title: "Nothing on the checklist",
                               message: "Documents, reservations to make, things to sort before you leave. Your AI can write one for this trip, or start your own below.")
                if model.journey.canEdit {
                    Button(PlanPart.checklist.draftAction) { Task { await model.draft(.checklist) } }
                        .buttonStyle(.lodestar(.ghost, small: true, isLoading: model.drafter.running == .checklist))
                        .disabled(model.drafter.isBusy)
                }
            }
            ForEach(sections, id: \.self) { name in
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    Text(name).textStyle(.label).foregroundStyle(Color.charcoal)
                    TripTaskList(model: model, tasks: tasks.filter { $0.section == name })
                }
            }
            if model.journey.canEdit {
                TripTaskAddForm(model: model, label: "Add to the checklist", placeholder: "Book airport parking", section: section) {
                    Menu {
                        ForEach(Array(Set(sections + ["Before you go", "Bookings"])).sorted(), id: \.self) { name in
                            Button(name) { section = name }
                        }
                    } label: {
                        Text("In \(section)")
                    }
                    .buttonStyle(.lodestar(.link, small: true))
                }
            }
        }
    }

    /// Sections in first-appearance order.
    nonisolated static func sections(_ tasks: [TripTask]) -> [String] {
        var out: [String] = []
        for t in tasks where !out.contains(t.section) { out.append(t.section) }
        return out
    }
}

/// Packing (`PackingTab` in `checklist-tab.tsx`): the checklist's "Packing" section.
struct TripPackingTab: View {
    let model: TripDetailModel

    var body: some View {
        let items = model.trip.tasks.filter(\.isPacking)
        let packed = items.filter(\.done).count
        VStack(alignment: .leading, spacing: Spacing.xl) {
            SectionHeader(title: "Packing", detail: items.isEmpty ? nil : "\(packed) of \(items.count) packed")
            if items.isEmpty {
                EmptyStateView(title: "Nothing to pack yet",
                               message: "Add what to bring below, or ask your AI to fill in the packing list for this trip.")
            } else {
                TripsListProgress(done: packed, total: items.count)
                TripTaskList(model: model, tasks: items)
            }
            if model.journey.canEdit {
                TripTaskAddForm(model: model, label: "Add to the packing list", placeholder: "Phone charger", section: TripTask.packingSection) { EmptyView() }
            }
        }
    }
}

/// How far along a list is.
private struct TripsListProgress: View {
    let done: Int
    let total: Int

    var body: some View {
        GeometryReader { proxy in
            Capsule().fill(Color.elevated).overlay(alignment: .leading) {
                Capsule().fill(Color.ink).frame(width: proxy.size.width * CGFloat(done) / CGFloat(max(total, 1)))
            }
        }
        .frame(height: 6)
        .motion(value: done)
        .accessibilityElement()
        .accessibilityLabel("\(done) of \(total) done")
    }
}

/// Checklist or packing rows on one card.
private struct TripTaskList: View {
    let model: TripDetailModel
    let tasks: [TripTask]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(tasks) { task in
                TripTaskRow(model: model, task: task)
                if task.id != tasks.last?.id { Hairline().padding(.leading, 54) }
            }
        }
        .card(padding: 0)
        .motion(value: tasks.map(\.id))
    }
}

/// A checklist or packing row: tick, title, due date, delete. Tapping the title ticks it too.
private struct TripTaskRow: View {
    let model: TripDetailModel
    let task: TripTask

    var body: some View {
        HStack(spacing: Spacing.xs) {
            TripsCheckbox(isOn: task.done, label: task.title, action: toggle)
                .disabled(!model.journey.canEdit)
            VStack(alignment: .leading, spacing: Spacing.xxs) {
                Text(task.title)
                    .textStyle(.bodyLG)
                    .foregroundStyle(task.done ? Color.mute : Color.ink)
                    .strikethrough(task.done)
                if !task.done, let due = task.due {
                    let deadline = TripsText.deadline(due, today: .today())
                    Text("by \(DateText.monthDay(due))").textStyle(.caption).foregroundStyle(deadline?.tone?.color ?? Color.mute)
                }
            }
            .padding(.vertical, Spacing.sm)
            .frame(maxWidth: .infinity, minHeight: Sizes.minTap, alignment: .leading)
            .contentShape(Rectangle())
            .onTapGesture { if model.journey.canEdit { toggle() } }
            if model.journey.canEdit {
                IconButton(systemName: "trash", accessibilityLabel: "Delete \(task.title)") { Task { await model.deleteTask(task.id) } }
            }
        }
        .padding(.horizontal, Spacing.xs)
        .padding(.vertical, Spacing.xs)
        .motion(Motion.fast, value: task.done)
    }

    private func toggle() {
        Task { await model.setDone(task, !task.done) }
    }
}

/// The add field under a list, with an optional control (the section menu) beside Add.
private struct TripTaskAddForm<Accessory: View>: View {
    let model: TripDetailModel
    let label: String
    let placeholder: String
    let section: String
    @ViewBuilder let accessory: () -> Accessory

    @State private var title = ""
    @State private var error: String?
    @State private var adding = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            LodestarField(label: label, text: $title, placeholder: placeholder, submitLabel: .done, onSubmit: add)
            HStack(spacing: Spacing.sm) {
                accessory()
                Spacer()
                Button("Add", action: add)
                    .buttonStyle(.lodestar(.ghost, small: true, isLoading: adding))
                    .disabled(adding || title.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            if let error { InlineError(message: error) }
        }
        .card()
    }

    private func add() {
        guard !adding, !title.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        adding = true
        Task {
            error = await model.addTask(title: title, section: section)
            if error == nil { title = "" }
            adding = false
        }
    }
}
