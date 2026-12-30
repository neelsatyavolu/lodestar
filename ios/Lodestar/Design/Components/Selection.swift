import SwiftUI

/// One choice out of a few, side by side: the highlight glides to the new one.
struct Segmented<Value: Hashable>: View {
    let options: [(value: Value, label: String)]
    @Binding var selection: Value
    var fullWidth = false
    @Namespace private var glide

    var body: some View {
        HStack(spacing: 0) {
            ForEach(options, id: \.value) { option in
                let isOn = option.value == selection
                Button { withMotion { selection = option.value } } label: {
                    Text(option.label)
                        .textStyle(.chip)
                        .fontWeight(isOn ? .medium : .regular)
                        .foregroundStyle(isOn ? Color.ink : Color.mute)
                        .lineLimit(1)
                        .padding(.horizontal, 14)
                        .frame(maxWidth: fullWidth ? .infinity : nil, minHeight: Sizes.chip)
                        .background {
                            if isOn { Capsule().fill(Color.raised).matchedGeometryEffect(id: "on", in: glide) }
                        }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isOn ? .isSelected : [])
            }
        }
        .padding(Spacing.xs)
        .background(Color.elevated, in: Capsule())
    }
}

/// A selectable capsule (multi or single select).
struct Chip: View {
    let title: String
    let isOn: Bool
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .textStyle(.chip)
                .foregroundStyle(isOn ? Color.primaryOn : Color.charcoal)
                .padding(.horizontal, 14)
                .frame(minHeight: Sizes.chip)
                .background(isOn ? Color.primaryFill : Color.elevated, in: Capsule())
                .frame(minHeight: Sizes.minTap)
                .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.95))
        .motion(Motion.fast, value: isOn)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

/// A capsule with a small switch and a label ("Trusted sellers only", "Nonstop").
struct ToggleChip: View {
    let title: String
    @Binding var isOn: Bool

    var body: some View {
        Button { isOn.toggle() } label: {
            HStack(spacing: Spacing.sm) {
                Capsule().fill(isOn ? Color.accent : Color.hairlineHover)
                    .frame(width: 30, height: 18)
                    .overlay(alignment: .leading) {
                        Circle().fill(Color.white).frame(width: 14, height: 14).padding(2).offset(x: isOn ? 12 : 0)
                    }
                Text(title).textStyle(.chip)
            }
            .foregroundStyle(isOn ? Color.ink : Color.mute)
            .padding(.trailing, Spacing.sm)
            .frame(minHeight: Sizes.minTap)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .motion(value: isOn)
        .accessibilityRepresentation { Toggle(title, isOn: $isOn) }
    }
}

/// The round tick of a list: it fills and draws its check.
struct Tick: View {
    let isOn: Bool

    var body: some View {
        ZStack {
            Circle().strokeBorder(Color.hairlineHover, lineWidth: 1.5)
            Circle().fill(Color.primaryFill).scaleEffect(isOn ? 1 : 0.2).opacity(isOn ? 1 : 0)
            CheckShape().trim(from: 0, to: isOn ? 1 : 0)
                .stroke(Color.primaryOn, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
                .frame(width: 10, height: 8)
        }
        .frame(width: 22, height: 22)
        .motion(value: isOn)
        .accessibilityHidden(true)
    }
}

private struct CheckShape: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.midY))
        path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.36, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        return path
    }
}

/// A compact select, for the choices that narrow a search.
struct MenuPill<Value: Hashable>: View {
    let title: String
    let options: [(value: Value, label: String)]
    @Binding var selection: Value

    var body: some View {
        Menu {
            Picker(title, selection: $selection) {
                ForEach(options, id: \.value) { Text($0.label).tag($0.value) }
            }
        } label: {
            HStack(spacing: Spacing.xs + 2) {
                Text(current).textStyle(.chip).foregroundStyle(Color.ink).lineLimit(1)
                Image(systemName: "chevron.down").font(.system(size: 10, weight: .semibold)).foregroundStyle(Color.mute)
            }
            .padding(.horizontal, 14)
            .frame(minHeight: Sizes.chip)
            .background(Color.elevated, in: Capsule())
            .frame(minHeight: Sizes.minTap)
            .contentShape(Rectangle())
        }
        .accessibilityLabel(title)
        .accessibilityValue(current)
    }

    private var current: String {
        options.first { $0.value == selection }?.label ?? title
    }
}
