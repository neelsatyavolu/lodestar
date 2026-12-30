import Foundation
import Testing
@testable import Lodestar

@Suite("Trip map framing")
struct TripsMapRegionTests {
    private typealias M = TripsMake

    private func pin(_ id: String, _ lat: Double, _ lng: Double, kind: ItemKind = .activity, status: ItemStatus = .planned) -> TripItem {
        M.item(id, kind: kind, status: status, day: "2027-01-12", details: M.details { $0.lat = lat; $0.lng = lng })
    }

    @Test func framesThePlacesAndNotTheFlightHome() throws {
        let region = try #require(TripsPlan.mapRegion([
            pin("fly", 37.6, -122.4, kind: .flight), pin("a", 35.0, 135.7), pin("b", 35.2, 135.9),
        ]))
        #expect(abs(region.center.latitude - 35.1) < 0.001)
        #expect(abs(region.center.longitude - 135.8) < 0.001)
        #expect(region.span.longitudeDelta < 1)
    }

    @Test func onlyFlightsShowsTheFirst() throws {
        let region = try #require(TripsPlan.mapRegion([pin("out", 34.4, 135.2, kind: .flight), pin("home", 37.6, -122.4, kind: .flight)]))
        #expect(abs(region.center.longitude - 135.2) < 0.001)
        #expect(region.span.latitudeDelta == 0.02)
    }

    @Test func nothingPinnedHasNoRegion() {
        #expect(TripsPlan.mapRegion([M.item("x", day: "2027-01-12"), pin("off", 1, 1, status: .cancelled)]) == nil)
    }
}

@Suite("Trip chart")
struct TripChartPlotTests {
    @Test func staysAPlainArcWithoutEnoughStops() {
        #expect(TripChartPlot.points([TripsMake.item("x", day: "2027-01-12")]).isEmpty)
    }

    @Test func plotsStopsInsideTheFrame() {
        let stops = [(35.0, 135.7), (35.1, 135.8), (34.9, 135.6)].enumerated().map { i, at in
            TripsMake.item("s\(i)", day: "2027-01-1\(i + 2)", details: TripsMake.details { $0.lat = at.0; $0.lng = at.1 })
        }
        let points = TripChartPlot.points(stops)
        #expect(points.count == 3)
        #expect(points.allSatisfy { CGRect(origin: .zero, size: TripChartPlot.size).contains($0) })
    }
}
