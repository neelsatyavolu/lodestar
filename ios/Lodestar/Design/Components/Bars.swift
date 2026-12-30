import SwiftUI

/// The bar of a pushed page. It replaces the system navigation bar, which iOS 26 draws as glass
/// (DESIGN.md has none). Apply with `.pageBar(_:)`.
private struct PageBar<Trailing: View>: ViewModifier {
    let title: String
    @ViewBuilder let trailing: () -> Trailing
    @Environment(\.dismiss) private var dismiss

    func body(content: Content) -> some View {
        content
            .safeAreaInset(edge: .top, spacing: 0) {
                HStack(spacing: 0) {
                    IconButton(systemName: "chevron.left", accessibilityLabel: "Back") { dismiss() }
                    Text(title).textStyle(.row).foregroundStyle(Color.ink).lineLimit(1)
                        .accessibilityAddTraits(.isHeader)
                    Spacer(minLength: Spacing.sm)
                    trailing()
                }
                .padding(.leading, Spacing.xs)
                .padding(.trailing, Spacing.sm)
                .frame(minHeight: Sizes.bar)
                .background(Color.canvas.ignoresSafeArea(edges: .top))
            }
            .toolbar(.hidden, for: .navigationBar)
            .background(SwipeBack().frame(width: 0, height: 0).accessibilityHidden(true))
    }
}

extension View {
    /// A pushed page's own bar: back, then its title.
    func pageBar(_ title: String) -> some View {
        modifier(PageBar(title: title) { EmptyView() })
    }

    /// The same, with the page's actions on the right.
    func pageBar(_ title: String, @ViewBuilder trailing: @escaping () -> some View) -> some View {
        modifier(PageBar(title: title, trailing: trailing))
    }

    /// Keeps the status bar readable over a page that scrolls under it.
    func statusBarPlane() -> some View {
        safeAreaInset(edge: .top, spacing: 0) {
            Color.canvas.frame(height: 0).background(Color.canvas.ignoresSafeArea(edges: .top))
        }
    }
}

/// Every sheet: its title and a close button, a scrolling body, and the action pinned below it.
struct SheetScaffold<Center: View, Content: View, Footer: View>: View {
    var title = ""
    @ViewBuilder var center: () -> Center
    @ViewBuilder var content: () -> Content
    @ViewBuilder var footer: () -> Footer
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: Spacing.sm) {
                Text(title).textStyle(.section).foregroundStyle(Color.ink).lineLimit(2)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                center()
                IconButton(systemName: "xmark", accessibilityLabel: "Close") { dismiss() }
            }
            .padding(.leading, Sizes.sheetPadding)
            .padding(.trailing, Spacing.sm)
            .padding(.top, Spacing.md)
            .padding(.bottom, Spacing.xs)
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.lg + Spacing.xs, content: content)
                    .padding(.horizontal, Sizes.sheetPadding)
                    .padding(.top, Spacing.sm)
                    .padding(.bottom, Spacing.xl)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollDismissesKeyboard(.interactively)
            if Footer.self != EmptyView.self {
                VStack(alignment: .leading, spacing: Spacing.md, content: footer)
                    .padding(.horizontal, Sizes.sheetPadding)
                    .padding(.vertical, Spacing.md)
                    .background(Color.card)
            }
        }
        .background(Color.card.ignoresSafeArea())
        .presentationBackground(Color.card)
        .presentationCornerRadius(Radius.sheet)
        .presentationDragIndicator(.hidden)
    }
}

extension SheetScaffold where Center == EmptyView {
    init(title: String, @ViewBuilder content: @escaping () -> Content, @ViewBuilder footer: @escaping () -> Footer) {
        self.init(title: title, center: { EmptyView() }, content: content, footer: footer)
    }
}

extension SheetScaffold where Center == EmptyView, Footer == EmptyView {
    init(title: String, @ViewBuilder content: @escaping () -> Content) {
        self.init(title: title, center: { EmptyView() }, content: content, footer: { EmptyView() })
    }
}
