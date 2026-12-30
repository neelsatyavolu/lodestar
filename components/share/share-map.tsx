"use client";

import type { Item } from "@/lib/journeys/types";
import { TripChart } from "../journeys/trip-chart";
import { TripMap } from "../journeys/trip-map";

/** The trip map on the share page: every pin, nothing to open. */
export function ShareMap({ items }: { items: Item[] }) {
  return <TripMap items={items} selectedId={null} day={null} onSelect={() => {}} />;
}

/** The chart of the trip's stops, as its cover: the share page can't look up photos. */
export function ShareCover({ items }: { items: Item[] }) {
  return <TripChart items={items} className="size-full" />;
}
