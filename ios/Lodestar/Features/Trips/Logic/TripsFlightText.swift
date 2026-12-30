import Foundation

/// Copy for the flight cards (`flight-card.tsx`, `flight-segment.tsx`), kept pure for tests.
enum TripsFlightText {
    /// "10:20 AM", or "—" without a time.
    static func clock(_ hhmm: String?) -> String {
        hhmm.map(ClockText.time12) ?? "—"
    }

    /// "Terminal 1 · Gate B12", or what's known of it.
    static func gateLine(_ e: TripsFlightView.End) -> String? {
        let parts = [e.terminal.map { "Terminal \($0)" }, e.gate.map { "Gate \($0)" }].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// One line on what's happening, shown in the status colour; nil before there's live status.
    static func liveLine(_ v: TripsFlightView) -> String? {
        let from = v.from, to = v.to
        let gate = from.gate.map { " · Gate \($0)" } ?? ""
        switch v.phase {
        case .booked, .live(.unknown): return nil
        case .live(.scheduled): return from.gate.map { "On time · Gate \($0)" } ?? "On time · the gate is posted on travel day"
        case .live(.checkin): return "Check-in open\(gate)"
        case .live(.boarding): return "Boarding now\(gate)"
        case .live(.departed):
            return "In the air · lands \(clock(to.time))" + (to.zone.map { " \($0)" } ?? "") + (to.gate.map { " at gate \($0)" } ?? "")
        case .live(.delayed): return "\(v.status) · now leaves \(clock(from.time))" + (from.gate.map { " from gate \($0)" } ?? "")
        case .live(.landed): return "Landed \(clock(to.time))" + (to.baggage.map { " · bags on carousel \($0)" } ?? "")
        case .live(.cancelled): return "Cancelled. Rebook with the airline."
        case .live(.diverted): return "Diverted. Check with the airline for where it's landing."
        }
    }

    /// The route line's caption: "lands 1:25 PM" in the air, else the duration.
    static func trackLabel(_ v: TripsFlightView) -> String? {
        if v.phase == .live(.departed), let t = v.to.time { return "lands \(clock(t))" }
        return v.minutes.map(TripsFlightView.duration)
    }

    /// "2h 05m in the air · clocks jump 1 hr" (the itinerary's flight card).
    static func airLine(_ v: TripsFlightView) -> String {
        let air = v.minutes.map { "\(TripsFlightView.duration($0)) in the air" } ?? "In the air"
        guard let shift = v.shift, shift != 0 else { return air }
        return "\(air) · clocks \(shift > 0 ? "jump" : "go back") \(hours(shift)) hr"
    }

    /// "Clocks go forward 1 hr on landing." (the Flights tab card's footer).
    static func shiftLine(_ v: TripsFlightView) -> String? {
        guard let shift = v.shift, shift != 0 else { return nil }
        return "Clocks \(shift > 0 ? "go forward" : "go back") \(hours(shift)) hr on landing."
    }

    /// "2h 05m · 4 travelers · Boeing 737-800" under the itinerary card's title.
    static func segmentSubtitle(_ v: TripsFlightView, guests: Int?) -> String {
        [v.minutes.map(TripsFlightView.duration), guests.map { "\($0) travelers" }, v.aircraft].compactMap { $0 }.joined(separator: " · ")
    }

    /// Whole hours print without a decimal; half-hour zones keep one ("5.5").
    private static func hours(_ minutes: Int) -> String {
        let h = Double(abs(minutes)) / 60
        return h == h.rounded() ? String(Int(h)) : String(format: "%g", h)
    }

    /// Live phases pulse their status dot.
    static func pulses(_ v: TripsFlightView) -> Bool {
        switch v.phase {
        case .live(.checkin), .live(.boarding), .live(.departed), .live(.delayed): true
        default: false
        }
    }
}
