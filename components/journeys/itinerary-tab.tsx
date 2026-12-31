import { Building2, CalendarDays, Map as MapIcon, Plus, UtensilsCrossed } from "lucide-react";
import { useEffect } from "react";
import { nowStop } from "@/lib/journeys/plan";
import type { Item, TripDetail } from "@/lib/journeys/types";
import { BearingProgress } from "../bearing";
import { scrollBehavior } from "../motion";
import { Button, Spinner } from "../ui";
import { AiButton, AiStatus, EmptyState, TabHead, type Generator } from "./ai-draft";
import { DaySection } from "./day-section";
import { ItemRow } from "./item-row";
import { today } from "./shared";
import type { Flights } from "./use-flights";

// Day by day: every stop in order with drive times, numbered like the map.

type Props = {
  trip: TripDetail;
  days: string[];
  gen: Generator;
  activeDay: string | null;
  selectedId: string | null;
  suggesting: "dining" | "hotels" | null;
  onSuggest: (kind: "dining" | "hotels") => void;
  onFocusDay: (d: string) => void;
  onOpen: (id: string) => void;
  flights: Flights;
  onReplace: (i: Item) => void;
  onDrop: (id: string) => void;
  onAdded: () => void;
  onAddBooking: () => void;
  onEdit: () => void;
  onMap: () => void;
};

export function ItineraryTab(p: Props) {
  const { trip, days, gen } = p;
  const hotelIdeas = trip.items.filter((i) => i.kind === "stay" && i.status === "suggested");
  const hasDates = Boolean(trip.startDate);
  const planned = trip.items.some((i) => i.kind !== "flight" && i.kind !== "stay" && i.status !== "cancelled");
  useJumpToNow(trip, days, p.selectedId);

  return (
    <div className="space-y-6">
      <TabHead title="Itinerary" sub={hasDates ? "Click a stop for details. Numbers match the map." : undefined}>
        <Button size="sm" variant="ghost" onClick={p.onAddBooking}>
          <Plus size={14} /> Add
        </Button>
        <AiButton gen={gen} part="itinerary" label={planned ? "Fill gaps with AI" : "Draft the days"} />
        <Button size="sm" variant="quiet" disabled={!hasDates || p.suggesting !== null} onClick={() => p.onSuggest("dining")}>
          {p.suggesting === "dining" ? <Spinner /> : <UtensilsCrossed size={14} aria-hidden />} Plan meals
        </Button>
        <Button size="sm" variant="quiet" disabled={!hasDates || !trip.destination || p.suggesting !== null} onClick={() => p.onSuggest("hotels")}>
          {p.suggesting === "hotels" ? <Spinner /> : <Building2 size={14} aria-hidden />} Find hotels
        </Button>
        <Button size="sm" variant="ghost" onClick={p.onMap} className="lg:hidden">
          <MapIcon size={14} /> Map
        </Button>
      </TabHead>
      {p.suggesting && <BearingProgress label={p.suggesting === "dining" ? "Planning meals around your days…" : "Searching live hotel prices…"} />}
      <AiStatus gen={gen} parts={["itinerary"]} />

      {hotelIdeas.length > 0 && (
        <section aria-labelledby="hotel-ideas">
          <h3 id="hotel-ideas" className="mb-3 text-[17px] font-semibold tracking-[-0.015em] text-ink">
            Hotel ideas
          </h3>
          <ul className="space-y-2">
            {hotelIdeas.map((i) => (
              <ItemRow key={i.id} item={i} selected={i.id === p.selectedId} onOpen={() => p.onOpen(i.id)} onChanged={p.onReplace} onRemoved={() => p.onDrop(i.id)} />
            ))}
          </ul>
        </section>
      )}

      {days.length === 0 ? (
        <EmptyState icon={<CalendarDays size={18} />} title="Add dates to plan day by day" body="Once the trip has dates, each day gets its own list, and your AI can draft them.">
          <Button size="sm" variant="primary" onClick={p.onEdit}>
            Add dates
          </Button>
        </EmptyState>
      ) : (
        <>
          {!planned && (
            <EmptyState icon={<CalendarDays size={18} />} title="The days are empty" body="Your AI can draft a day-by-day plan around what's already booked and what you like. Or add places to each day below.">
              <AiButton gen={gen} part="itinerary" variant="primary" />
            </EmptyState>
          )}
          <ol className="space-y-11">
            {days.map((d) => (
              <DaySection key={d} journey={trip} date={d} active={d === p.activeDay} selectedId={p.selectedId} onFocusDay={() => p.onFocusDay(d)} onOpen={p.onOpen} flights={p.flights} onReplace={p.onReplace} onDrop={p.onDrop} onAdded={p.onAdded} />
            ))}
          </ol>
        </>
      )}
      {trip.items.some((i) => i.kind === "dining" && i.status === "suggested") && <p className="text-[13px] text-mute">Meal ideas come from the AI&apos;s knowledge, not live listings. Check hours and book ahead.</p>}
    </div>
  );
}

/**
 * During the trip, opening the itinerary lands on what's on now: the stop happening
 * (or next up) today, else today's heading. Runs once per opening of the tab, and not
 * when a stop is already open (from the address or the map).
 */
function useJumpToNow(trip: TripDetail, days: string[], selectedId: string | null) {
  useEffect(() => {
    const date = today();
    if (selectedId || !days.includes(date)) return;
    const clock = new Date().toTimeString().slice(0, 5);
    const id = nowStop(trip.items, date, clock);
    // A stop folded into a flight's card has no element of its own: fall back to the day.
    const target = (id && document.getElementById(`item-${id}`)) || document.getElementById(`day-${date}`);
    const frame = requestAnimationFrame(() => target?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }));
    return () => cancelAnimationFrame(frame);
    // Once per opening: later edits to the trip shouldn't yank the page around.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
