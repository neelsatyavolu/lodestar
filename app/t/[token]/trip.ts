import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { sharedJourney } from "@/lib/db/journeys";
import { day } from "@/lib/format";
import { publicTrip, type SharedTrip } from "@/lib/journeys/share";

// The shared trip behind a link, looked up once per request and reused by the
// page, its metadata and its link-preview image.

const TOKEN = /^[\w-]{32}$/;

export const sharedTrip = cache(async (token: string): Promise<SharedTrip | null> => {
  const trip = TOKEN.test(token) ? await sharedJourney(await getDb(), token) : null;
  return trip ? publicTrip(trip) : null;
});

/** "Mar 1 – Mar 10, 2027", or null when the trip has no dates. */
export function tripDates(t: Pick<SharedTrip, "startDate" | "endDate">): string | null {
  if (!t.startDate) return null;
  const short = (iso: string) => day(iso).replace(/^\w+, /, "");
  const year = (t.endDate ?? t.startDate).slice(0, 4);
  return !t.endDate || t.endDate === t.startDate ? `${short(t.startDate)}, ${year}` : `${short(t.startDate)} – ${short(t.endDate)}, ${year}`;
}

/** "Lisbon · Mar 1 – Mar 10, 2027 · 2 travelers" */
export function tripSummary(t: SharedTrip): string {
  const travelers = t.travelers && t.travelers > 1 ? `${t.travelers} travelers` : null;
  return [t.destination, tripDates(t), travelers].filter(Boolean).join(" · ");
}
