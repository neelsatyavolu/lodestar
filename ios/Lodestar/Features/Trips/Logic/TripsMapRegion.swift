import MapKit

extension TripsPlan {
    /// The part of the world to open the map on: every pinned place with some room around it. Flights
    /// count only when there's nothing else, and then just the first, or the flight home would show an ocean.
    static func mapRegion(_ items: [TripItem]) -> MKCoordinateRegion? {
        let pinned = items.filter { $0.details.isPinned && $0.status != .cancelled }
        let places = pinned.filter { $0.kind != .flight }
        let points = (places.isEmpty ? Array(pinned.prefix(1)) : places).compactMap { item in
            item.details.lat.flatMap { lat in item.details.lng.map { CLLocationCoordinate2D(latitude: lat, longitude: $0) } }
        }
        let lats = points.map(\.latitude), lngs = points.map(\.longitude)
        guard let south = lats.min(), let north = lats.max(), let west = lngs.min(), let east = lngs.max() else { return nil }
        let smallest = 0.02
        return MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: (south + north) / 2, longitude: (west + east) / 2),
            span: MKCoordinateSpan(latitudeDelta: min(170, max(smallest, (north - south) * 1.5)),
                                   longitudeDelta: min(350, max(smallest, (east - west) * 1.5)))
        )
    }
}
