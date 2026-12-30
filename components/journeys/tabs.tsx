// The trip page's tabs, kept in the address (?trip=<id>&tab=book&item=<id>)
// so a reload, a shared link or an agent driving the browser lands where you
// were, with the open stop's details showing.

import { useEffect } from "react";
import { canAnimate, useGlide } from "../motion";

export const TABS = [
  { id: "overview", label: "Overview" },
  { id: "itinerary", label: "Itinerary" },
  { id: "flights", label: "Flights" },
  { id: "hotels", label: "Hotels" },
  { id: "book", label: "To book" },
  { id: "bookings", label: "Bookings" },
  { id: "budget", label: "Budget" },
  { id: "checklist", label: "Checklist" },
  { id: "packing", label: "Packing" },
] as const;
export type Tab = (typeof TABS)[number]["id"];

const isTab = (v: string | null): v is Tab => TABS.some((t) => t.id === v);

/** The trip, tab and open item in the address, if any. */
export function readLocation(): { trip: string | null; tab: Tab | null; item: string | null } {
  if (typeof window === "undefined") return { trip: null, tab: null, item: null };
  const q = new URLSearchParams(window.location.search);
  const tab = q.get("tab");
  return { trip: q.get("trip"), tab: isTab(tab) ? tab : null, item: q.get("item") };
}

/** Writes the open trip, tab and item to the address without a navigation; null clears them. */
export function writeLocation(trip: string | null, tab: Tab | null, item: string | null = null): void {
  const url = new URL(window.location.href);
  if (trip) url.searchParams.set("trip", trip);
  else url.searchParams.delete("trip");
  if (trip && tab && tab !== "overview") url.searchParams.set("tab", tab);
  else url.searchParams.delete("tab");
  if (trip && item) url.searchParams.set("item", item);
  else url.searchParams.delete("item");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function TabBar({ tab, onChange, counts }: { tab: Tab; onChange: (t: Tab) => void; counts: Partial<Record<Tab, string>> }) {
  const row = useGlide<HTMLDivElement>();
  // The chosen tab stays in view when the row is wider than the screen.
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[data-on]");
    const box = row.current?.parentElement;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: canAnimate() ? "smooth" : "auto" });
  }, [tab, row]);
  return (
    <nav aria-label="Trip sections" className="sticky top-(--bar) z-20 -mx-4 overflow-x-auto bg-canvas px-4 py-2 [scrollbar-width:none] sm:-mx-3 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div ref={row} className="glide relative flex w-max gap-0.5 [--glide:var(--elevated)]">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              aria-current={active ? "page" : undefined}
              data-on={active ? "" : undefined}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[14px] font-medium pointer-coarse:h-11 ${active ? "text-ink" : "text-mute hover:text-ink"}`}
            >
              {t.label}
              {counts[t.id] && <span className="text-[13px] font-normal text-mute tnum">{counts[t.id]}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
