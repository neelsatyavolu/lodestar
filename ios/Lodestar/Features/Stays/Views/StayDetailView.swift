import SwiftUI

/// One hotel: photo, facts, every amenity, and who sells it with taxes and fees.
/// Fetches `/api/stays/prices` once per result set (the model caches it).
struct StayDetailView: View {
    let model: StaysSearchModel
    let hotel: Hotel
    let trustedOnly: Bool

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.xl) {
                RemoteImage(source: hotel.image, cornerRadius: Radius.card)
                    .frame(maxWidth: .infinity)
                    .frame(height: 232)
                VStack(alignment: .leading, spacing: Spacing.md) {
                    StayFacts(hotel: hotel, amenityLines: nil)
                    StayFromPrice(price: hotel.price)
                }
                if let query = model.results?.query {
                    Text(StaysCopy.subtitle(query)).textStyle(.body).foregroundStyle(Color.mute)
                }
                sellers
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Spacing.xxxl)
        }
        .canvasBackground()
        .pageBar(hotel.name)
        .onAppear { model.loadPrices(for: hotel) }
    }

    private var sellers: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            Text(StaysCopy.sellersTitle).textStyle(.section).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
            offers.card()
        }
    }

    private var offers: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            switch model.priceState(for: hotel) {
            case .idle, .loading:
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    ForEach(0..<3, id: \.self) { _ in Skeleton(height: 48, radius: Radius.well, fill: .deep) }
                    LoadingStateView(message: StaysCopy.pricesLoading)
                }
            case .failed(let message):
                ErrorStateView(message: message) { model.loadPrices(for: hotel, force: true) }
            case .loaded(let prices):
                StayOffersPanel(prices: prices, nights: model.results?.query.nights ?? 1, trustedOnly: trustedOnly)
            }
        }
    }
}
