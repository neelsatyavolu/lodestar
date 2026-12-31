import SwiftUI

/// The app's own tab bar: opaque, on the page's plane, with the star over the tab you're on and
/// gliding to the next. It replaces the system bar, which iOS 26 draws as glass (DESIGN.md has none).
struct AppTabBar: View {
    @Binding var selection: AppTab
    /// The tab you're on was tapped again: go back to its first page.
    let onReselect: () -> Void
    @Namespace private var glide

    /// Where each tab is on screen, for the tour to point at.
    @MainActor static var frames: [AppTab: CGRect] = [:]

    private static let items: [(tab: AppTab, title: String, symbol: String)] = [
        (.search, "Flights", "airplane"), (.stays, "Stays", "bed.double"), (.plan, "Plan", "text.bubble"),
        (.trips, "Trips", "suitcase"), (.account, "Account", "person"),
    ]

    var body: some View {
        VStack(spacing: 0) {
            Hairline()
            HStack(spacing: 0) {
                ForEach(Self.items, id: \.tab) { item in
                    button(item.tab, title: item.title, symbol: item.symbol)
                }
            }
            .padding(.horizontal, Spacing.sm)
            .motion(value: selection)
        }
        .background(Color.canvas.ignoresSafeArea(edges: .bottom))
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isTabBar)
    }

    private func button(_ tab: AppTab, title: String, symbol: String) -> some View {
        let isOn = selection == tab
        return Button { if isOn { onReselect() } else { selection = tab } } label: {
            VStack(spacing: 3) {
                ZStack {
                    Image(systemName: symbol).opacity(isOn ? 0 : 1)
                    Image(systemName: symbol).symbolVariant(.fill).opacity(isOn ? 1 : 0)
                }
                .font(.system(size: 19))
                .frame(height: 24)
                Text(title).textStyle(.hint).fontWeight(.medium).lineLimit(1)
            }
            .foregroundStyle(isOn ? Color.ink : Color.mute)
            .padding(.top, 15)
            .padding(.bottom, Spacing.xs)
            .frame(maxWidth: .infinity, minHeight: 54)
            .overlay(alignment: .top) {
                if isOn {
                    StarShape().fill(Color.accent)
                        .matchedGeometryEffect(id: "star", in: glide)
                        .frame(width: 10, height: 10)
                        .offset(y: 3)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(PressStyle(scale: 0.94))
        // A bar's labels stop growing where the system's do; a long press shows them large.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .accessibilityShowsLargeContentViewer { Label(title, systemImage: symbol) }
        .accessibilityAddTraits(isOn ? .isSelected : [])
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { Self.frames[tab] = $0 }
    }
}

/// One tab's page. It comes in from its side of the bar while the old page leaves at once, so their text
/// never overlaps. Pages not showing stay alive, out of sight and out of reach.
struct TabPage<Content: View>: View {
    let tab: AppTab
    let selected: AppTab
    @ViewBuilder let content: Content
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let isOn = tab == selected
        content
            .environment(\.isTabShowing, isOn)
            // There almost at once; the movement does the talking.
            .opacity(isOn ? 1 : 0)
            .animation(isOn && !reduceMotion ? Motion.ease(0.12) : nil, value: isOn)
            .offset(x: isOn || reduceMotion ? 0 : (tab.position > selected.position ? 16 : -16))
            .animation(isOn && !reduceMotion ? Motion.spring : nil, value: isOn)
            .allowsHitTesting(isOn)
            .accessibilityHidden(!isOn)
            .zIndex(isOn ? 1 : 0)
    }
}

extension EnvironmentValues {
    /// Whether the tab this view lives in is the one on screen. Hidden tabs stay alive, so work that
    /// should pause or refresh with visibility keys on this instead of appearing.
    @Entry var isTabShowing = true
}
