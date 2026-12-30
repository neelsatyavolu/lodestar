import { ArrowUpRight, ChevronDown, Leaf, Plug, Wifi } from "lucide-react";
import { useState } from "react";
import { airlineName } from "@/lib/airlines";
import { clock, day, dayShift, duration, money, plural } from "@/lib/format";
import type { Itinerary, Leg, Slice } from "@/lib/types";
import type { Verified } from "@/lib/verify";
import { RouteLine } from "./bearing";
import { AirlineLogo } from "./logo";
import { Reveal, Tick } from "./motion";
import { SellersPanel, type OnBook } from "./sellers-panel";
import { Button, Pill, Spinner, StatusDot } from "./ui";

export type SellerCheck = { state: "loading" } | { state: "done"; data: Verified } | { state: "error"; error: string };

function airlinesOf(s: Slice): { code: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const l of s.legs) if (!seen.has(l.airline.code)) seen.set(l.airline.code, airlineName(l.airline.code, l.airline.name));
  return [...seen].map(([code, name]) => ({ code, name }));
}

export function allAirlines(it: Itinerary): { code: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const s of it.slices) for (const a of airlinesOf(s)) seen.set(a.code, a.name);
  return [...seen].map(([code, name]) => ({ code, name }));
}

function SliceRow({ slice, label, alt }: { slice: Slice; label?: string; alt: Set<string> }) {
  const first = slice.legs[0];
  const last = slice.legs[slice.legs.length - 1];
  const shift = dayShift(first.depart, last.arrive);
  const airlines = airlinesOf(slice);
  const via = slice.layovers.map((l) => l.airport).filter(Boolean).join(", ");
  const end = (time: string, code: string, right = false, late = 0) => (
    <span className={`shrink-0 ${right ? "sm:text-left" : ""}`}>
      <span className="block whitespace-nowrap text-[16px] font-medium leading-6 text-ink tnum">
        {time}
        {late > 0 && <sup className="ml-0.5 text-[12px] text-mute">+{late}</sup>}
      </span>
      <span className={`block text-[13px] font-semibold ${alt.has(code) ? "text-accent" : "text-mute"}`} title={alt.has(code) ? "Nearby airport" : undefined}>
        {code}
      </span>
    </span>
  );
  return (
    <div className="flex items-center gap-4">
      <span className="flex w-9 shrink-0 -space-x-3 max-sm:hidden">
        {airlines.slice(0, 2).map((a) => (
          <AirlineLogo key={a.code} code={a.code} name={a.name} size={airlines.length > 1 ? 24 : 32} />
        ))}
      </span>
      <span className="w-40 min-w-0 shrink-0 max-md:hidden">
        <span className="block truncate text-[14px] text-ink">{airlines.map((a) => a.name).join(", ")}</span>
        <span className="block truncate text-[13px] text-mute">
          {label && `${label} · `}
          {day(first.depart)}
        </span>
      </span>
      <span className="grid min-w-0 flex-1 grid-cols-[72px_minmax(48px,1fr)_84px] items-center gap-3">
        {end(clock(first.depart), first.from)}
        <span className="min-w-0 text-center text-[12px] leading-4 text-mute">
          <span className="block truncate tnum">{duration(slice.minutes)}</span>
          <RouteLine stops={slice.stops} className="my-0.5" />
          <span className="block truncate">{slice.stops ? `${plural(slice.stops, "stop")}${via ? ` ${via}` : ""}` : "Nonstop"}</span>
        </span>
        {end(clock(last.arrive), last.to, true, shift)}
      </span>
    </div>
  );
}

function amenity(leg: Leg, key: string): boolean {
  return Boolean(leg.amenities && leg.amenities[key]);
}

function LegDetail({ leg }: { leg: Leg }) {
  return (
    <div className="flex gap-3">
      <AirlineLogo code={leg.airline.code} name={leg.airline.name} size={20} />
      <div className="min-w-0 flex-1 text-[14px]">
        <div className="text-ink tnum">
          {clock(leg.depart)} {leg.from_name ?? leg.from} <span className="text-mute">{leg.from}</span>
        </div>
        <div className="my-1.5 text-[13px] leading-relaxed text-mute">
          {duration(leg.minutes)} · {airlineName(leg.airline.code, leg.airline.name)} <span className="tnum">{leg.airline.code} {leg.flight_number}</span>
          {leg.operating && leg.operating.code !== leg.airline.code && <> · operated by {leg.operating.name}</>}
          {leg.aircraft && <> · {leg.aircraft}</>}
          {leg.legroom && <> · {leg.legroom} legroom</>}
        </div>
        <div className="text-ink tnum">
          {clock(leg.arrive)} {leg.to_name ?? leg.to} <span className="text-mute">{leg.to}</span>
        </div>
        <div className="mt-1.5 flex gap-3 text-[13px] text-mute">
          {amenity(leg, "wifi") && (
            <span className="inline-flex items-center gap-1">
              <Wifi size={12} /> Wi-Fi
            </span>
          )}
          {(amenity(leg, "power") || amenity(leg, "usb_power")) && (
            <span className="inline-flex items-center gap-1">
              <Plug size={12} /> Power
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function SliceDetail({ slice, label }: { slice: Slice; label: string }) {
  return (
    <div>
      <div className="mb-3 text-[14px] font-medium text-ink">
        {label} · {day(slice.legs[0].depart)} · {duration(slice.minutes)}
        {slice.co2_kg && (
          <span className="ml-3 inline-flex items-center gap-1 text-[13px] font-normal text-mute">
            <Leaf size={11} /> {slice.co2_kg} kg CO₂{slice.co2_delta_pct !== null && ` (${slice.co2_delta_pct > 0 ? "+" : ""}${slice.co2_delta_pct}% vs typical)`}
          </span>
        )}
      </div>
      <div className="space-y-3">
        {slice.legs.map((leg, i) => (
          <div key={`${leg.flight_number}-${i}`}>
            <LegDetail leg={leg} />
            {slice.layovers[i] && (
              <div className="my-3 ml-8 flex items-center gap-2 rounded-md bg-deep px-3 py-2 text-[13px] text-body">
                {hardLayover(slice.layovers[i]) && <StatusDot state="warn" />}
                {duration(slice.layovers[i].minutes)} layover in {slice.layovers[i].city ?? slice.layovers[i].airport}
                {slice.layovers[i].overnight && " · overnight"}
                {slice.layovers[i].change_of_airport && " · change airports"}
                {slice.layovers[i].minutes < 60 && " · tight connection"}
              </div>
            )}
          </div>
        ))}
      </div>
      {slice.self_transfer && (
        <p className="mt-3 flex items-start gap-2 text-[13px] leading-relaxed text-body">
          <StatusDot state="warn" className="mt-1" />
          Self-transfer: separate tickets. You collect and re-check bags, and a missed connection is on you.
        </p>
      )}
    </div>
  );
}

function hardLayover(l: Slice["layovers"][number]): boolean {
  return l.minutes < 60 || l.overnight || l.change_of_airport;
}

function SellerLine({ check, googlePrice, trustedOnly }: { check?: SellerCheck; googlePrice: number; trustedOnly: boolean }) {
  if (!check) return null;
  if (check.state === "loading")
    return (
      <div className="inline-flex items-center gap-2 text-[13px] text-mute">
        <Spinner className="!size-2.5" /> Checking sellers
      </div>
    );
  if (check.state === "error") return <div className="text-[13px] text-mute">Couldn&apos;t check sellers</div>;
  const v = check.data;
  if (v.lowestTrusted === null)
    return (
      <div className="inline-flex items-center gap-1.5 text-[13px] text-charcoal">
        <StatusDot state="warn" className="!size-1.5" /> Only unvetted agencies
      </div>
    );
  const airline = v.sellers.find((s) => s.tier === "airline" && s.lowest === v.lowestTrusted);
  const label = airline ? "Airline direct" : v.trustedSeller;
  const differs = trustedOnly && Math.round(v.lowestTrusted) !== Math.round(googlePrice);
  return (
    <div className="inline-flex items-center justify-end gap-1.5 text-[13px] text-charcoal">
      <StatusDot state={differs ? "warn" : "ok"} className="!size-1.5" />
      {label}
      {differs && v.lowestTrusted > googlePrice && <span className="text-mute"> · {money(googlePrice)} elsewhere</span>}
    </div>
  );
}

export function displayPrice(it: Itinerary, check: SellerCheck | undefined, trustedOnly: boolean): number {
  if (trustedOnly && check?.state === "done" && check.data.lowestTrusted !== null) return check.data.lowestTrusted;
  return it.price;
}

export function ItineraryCard({
  it,
  badges,
  check,
  onCheck,
  trustedOnly,
  alt,
  highlight,
  onBook,
}: {
  it: Itinerary;
  badges: string[];
  check?: SellerCheck;
  onCheck: () => void;
  trustedOnly: boolean;
  alt: Set<string>;
  highlight?: boolean;
  /** Only offered when the exact flights can be read again later. */
  onBook?: OnBook;
}) {
  const [open, setOpen] = useState(false);
  const price = displayPrice(it, check, trustedOnly);
  return (
    <article id={`it-${it.id}`} className={`scroll-mt-24 rounded-xl bg-card outline-2 -outline-offset-2 transition-[outline-color] duration-500 ${highlight ? "outline-accent" : "outline-transparent"}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="group flex w-full cursor-pointer items-center gap-x-6 gap-y-4 rounded-xl p-4 text-left hover:bg-hover max-sm:flex-wrap sm:px-5">
        <div className="min-w-0 flex-1 space-y-4 max-sm:basis-full">
          {badges.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {badges.map((b) => (
                <Pill key={b} tone={b === "Best" ? "accent" : "neutral"} dot={b === "Self-transfer" ? "warn" : undefined}>
                  {b}
                </Pill>
              ))}
            </div>
          )}
          {it.slices.map((s, i) => (
            <SliceRow key={i} slice={s} label={it.slices.length > 1 ? (i === 0 ? "Out" : "Back") : undefined} alt={alt} />
          ))}
        </div>
        <div className="shrink-0 max-sm:flex max-sm:w-full max-sm:items-center max-sm:justify-between sm:w-36 sm:text-right">
          <div className="max-sm:order-2 max-sm:text-right">
            <Tick value={price} className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              {money(price)}
            </Tick>
            <div className="text-[13px] leading-4 text-mute">{it.slices.length > 1 ? "round trip" : "one way"}</div>
          </div>
          {check && (
            <div className="min-h-5 sm:mt-1.5">
              <SellerLine check={check} googlePrice={it.price} trustedOnly={trustedOnly} />
            </div>
          )}
        </div>
        <ChevronDown size={18} className={`shrink-0 text-mute transition-transform duration-(--spring-ms) ease-spring group-hover:text-ink max-sm:hidden ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <Reveal open={open}>
        <div className="mx-4 grid gap-x-10 gap-y-8 border-t border-hairline py-5 sm:mx-5 lg:grid-cols-2">
          <div className="space-y-7">
            {it.slices.map((s, i) => (
              <SliceDetail key={i} slice={s} label={it.slices.length > 1 ? (i === 0 ? "Outbound" : "Return") : "Flight"} />
            ))}
          </div>
          <div>
            <div className="mb-3 text-[14px] font-medium text-ink">Book this flight</div>
            <div className={`space-y-3 ${check ? "mb-5" : ""}`}>
              <div className="flex flex-wrap gap-2">
                <a href={it.booking_url} target="_blank" rel="noopener noreferrer" className="press inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-primary-on hover:bg-primary-hover pointer-coarse:h-11">
                  Book on Google Flights <ArrowUpRight size={15} aria-hidden />
                </a>
                {!check && it.tfs && <Button onClick={onCheck}>Check sellers here</Button>}
              </div>
              <p className="text-[13px] leading-relaxed text-mute">Opens this exact itinerary with every seller and fare. Lodestar never sells tickets.</p>
            </div>
            {check?.state === "loading" && (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-14 rounded-lg" />
                ))}
                <p className="pt-1 text-[13px] text-mute">Reading the live booking page for this exact itinerary…</p>
              </div>
            )}
            {check?.state === "error" && (
              <div className="space-y-3 text-[14px] text-body">
                <p>{check.error}</p>
                <Button size="sm" onClick={onCheck}>
                  Try again
                </Button>
              </div>
            )}
            {check?.state === "done" && <SellersPanel verified={check.data} trustedOnly={trustedOnly} onBook={it.tfs ? onBook : undefined} />}
          </div>
        </div>
      </Reveal>
    </article>
  );
}
