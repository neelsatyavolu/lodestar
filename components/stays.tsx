import { CircleAlert, Search } from "lucide-react";
import { useRef, useState } from "react";
import { ApiError, post } from "@/lib/client";
import { addDays, day, plural } from "@/lib/format";
import type { FlexSaving } from "@/lib/stays/flex";
import type { VerifiedOffer } from "@/lib/stays/offers";
import { MAX_ADULTS, MAX_NIGHTS, nights, type Hotel, type StaysSearch } from "@/lib/stays/types";
import { shortLabel } from "@/lib/calendar";
import { Bearing, BearingProgress } from "./bearing";
import { Hero } from "./hero";
import { DateRangeField } from "./journeys/date-field";
import { useCascade } from "./motion";
import { StayCard, type OfferCheck } from "./stay-card";
import { Button, Select } from "./ui";

// Stays: hotel search over Google Hotels, with every seller's price checked
// and the same trust tiers as flights. Each search also tries arriving a
// night earlier or later, in the background.

/** `id` changes with every search, so late answers from an older one are dropped. */
type Result = { id: number; query: StaysSearch; hotels: Hotel[]; url: string };
type Flex = { state: "loading" } | { state: "done"; savings: Record<string, FlexSaving> } | { state: "error" };

const errorText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);
const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

function defaultStay(): StaysSearch {
  const checkin = addDays(new Date().toISOString().slice(0, 10), 21);
  return { city: "", checkin, checkout: addDays(checkin, 3), adults: 2 };
}

export function Stays({ trustedOnly }: { trustedOnly: boolean }) {
  const [form, setForm] = useState<StaysSearch>(defaultStay);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, OfferCheck>>({});
  const [flex, setFlex] = useState<Flex | null>(null);
  const running = useRef<AbortController | null>(null);
  // Seller checks belong to the results on screen: a new result set aborts the old ones.
  const generation = useRef(0);
  const checking = useRef<AbortController>(new AbortController());

  const today = new Date().toISOString().slice(0, 10);
  const stayNights = nights(form);
  const ready = form.city.trim().length >= 2 && form.checkin >= today && stayNights >= 1 && stayNights <= MAX_NIGHTS;

  const search = async (q: StaysSearch) => {
    running.current?.abort();
    const ctrl = new AbortController();
    running.current = ctrl;
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ hotels: Hotel[]; url: string }>("/api/stays/search", q, ctrl.signal);
      const id = ++generation.current;
      checking.current.abort();
      checking.current = new AbortController();
      setChecks({});
      setResult({ id, query: q, ...data });
      setFlex({ state: "loading" });
      post<{ savings: Record<string, FlexSaving> }>("/api/stays/flex", q, checking.current.signal)
        .then((r) => setFlex({ state: "done", savings: r.savings }))
        .catch((err) => !isAbort(err) && setFlex({ state: "error" }));
    } catch (err) {
      if (!isAbort(err)) setError(errorText(err, "The hotel search failed. Try again."));
    } finally {
      if (running.current === ctrl) setBusy(false);
    }
  };

  /** Seller prices for one hotel of the results `id`; dropped once newer results are on screen. */
  const check = async (id: number, q: StaysSearch, key: string) => {
    const current = () => generation.current === id;
    setChecks((c) => ({ ...c, [key]: { state: "loading" } }));
    try {
      const r = await post<{ offers: VerifiedOffer[]; url: string }>("/api/stays/prices", { key, checkin: q.checkin, checkout: q.checkout, adults: q.adults }, checking.current.signal);
      if (current()) setChecks((c) => ({ ...c, [key]: { state: "done", offers: r.offers, url: r.url } }));
    } catch (err) {
      if (current() && !isAbort(err)) setChecks((c) => ({ ...c, [key]: { state: "error", error: errorText(err, "Couldn't read this hotel's prices.") } }));
    }
  };

  const shift = (s: FlexSaving) => {
    if (!result) return;
    const next = { ...result.query, checkin: s.checkin, checkout: s.checkout };
    setForm(next);
    search(next);
  };

  const savings = flex?.state === "done" ? flex.savings : {};
  const list = useCascade<HTMLDivElement>(result?.id);
  const found = result ? Object.keys(savings).length : 0;

  return (
    <section className={result ? "pb-6 pt-4" : "pb-10 pt-6 sm:pt-12"}>
      {!result && (
        <Hero
          title="Hotels too."
          second="Sellers you can trust."
          art={<Bearing from={form.checkin ? shortLabel(form.checkin) : ""} to={form.checkout ? shortLabel(form.checkout) : ""} hints={["Check in", "Check out"]} marks={Math.min(Math.max(stayNights - 1, 0), 8)} busy={busy} />}
        >
          Live prices from Google Hotels, checked seller by seller with taxes included. Every search also tries arriving a night earlier or later, and shows what a refundable rate costs.
        </Hero>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) search({ ...form, city: form.city.trim() });
        }}
        className="grid gap-2 rounded-2xl bg-card p-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,0.7fr)_auto]"
      >
        <label className="block cursor-text rounded-lg bg-deep px-4 py-3 hover:bg-elevated has-[input:focus]:bg-elevated">
          <span className="block text-[13px] text-mute">Where</span>
          <input
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="City or neighborhood"
            maxLength={80}
            className="mt-1 h-7 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-mute focus-visible:outline-none!"
            autoComplete="off"
          />
        </label>
        <DateRangeField
          look="cell"
          label="Check in – check out"
          min={today}
          start={form.checkin || null}
          end={form.checkout || null}
          // Check-in and check-out on the same day means one night.
          onChange={(a, b) => setForm({ ...form, checkin: a ?? "", checkout: a && b === a ? addDays(a, 1) : (b ?? "") })}
        />
        <Select look="cell" label="Guests" value={form.adults} onChange={(adults) => setForm({ ...form, adults })} options={Array.from({ length: MAX_ADULTS }, (_, i) => [i + 1, plural(i + 1, "adult")])} />
        <Button type="submit" size="lg" variant="primary" disabled={!ready || busy} className="sm:!h-full sm:!rounded-lg lg:px-7">
          <Search size={17} /> {busy ? "Searching…" : "Search"}
        </Button>
        {stayNights > MAX_NIGHTS && <p className="px-2 pb-1 text-[13px] text-danger sm:col-span-full">Stays are up to {MAX_NIGHTS} nights.</p>}
      </form>

      {error && (
        <p role="alert" className="rise mt-4 flex items-center gap-3 rounded-xl bg-card p-4 text-[14px] text-ink">
          <CircleAlert size={17} className="shrink-0 text-danger" aria-hidden /> {error}
        </p>
      )}
      {busy && (
        <div className="mt-8 space-y-3">
          <BearingProgress label="Reading live hotel prices" />
          {!result && [0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[128px] rounded-xl" />)}
        </div>
      )}

      {result && (
        <div className="mt-8 space-y-4">
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
              {plural(result.hotels.length, "stay")} in {result.query.city}
            </h2>
            <p className="mt-1 text-[14px] text-mute">
              {day(result.query.checkin)} – {day(result.query.checkout)}, {plural(nights(result.query), "night")}, one room for {plural(result.query.adults, "adult")}. Google&apos;s lowest price a night before taxes; open a stay for every seller&apos;s price with taxes and fees.
            </p>
            <p className="mt-1 min-h-5 text-[14px] text-mute">
              {flex?.state === "loading" && "Checking a night earlier and later…"}
              {flex?.state === "done" && (found ? `${plural(found, "stay")} cost less a night earlier or later.` : "Moving a night doesn't save much here.")}
              {flex?.state === "error" && "Couldn't check nearby dates."}
            </p>
          </div>
          <div ref={list} className="space-y-3">
            {result.hotels.map((h) => (
              <StayCard key={`${result.id}:${h.key}`} hotel={h} nights={nights(result.query)} check={checks[h.key]} onCheck={() => check(result.id, result.query, h.key)} saving={savings[h.key]} onShift={shift} trustedOnly={trustedOnly} />
            ))}
          </div>
          <a href={result.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 text-[14px] text-accent hover:underline">
            See more on Google Hotels
          </a>
        </div>
      )}
    </section>
  );
}
