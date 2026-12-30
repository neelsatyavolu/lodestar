import { ArrowLeftRight, ArrowUpDown, Search } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { addDays } from "@/lib/format";
import type { Cabin, MaxStops } from "@/lib/types";
import { AirportField } from "./airport-field";
import { DateRangeField } from "./date-picker";
import { Button, Segmented, Select, Toggle } from "./ui";

export type FormState = {
  from: string[];
  to: string[];
  depart: string;
  return: string | null;
  roundTrip: boolean;
  adults: number;
  cabin: Cabin;
  stops: MaxStops;
  bags: number;
  nearby: boolean;
  flexible: boolean;
  split: boolean;
};

/** Today's date where the traveller is, not in UTC. */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

const noSubscribe = () => () => {};

/** The traveller's local date after hydration; the UTC date while server rendering. */
function useToday(): string {
  return useSyncExternalStore(noSubscribe, localToday, utcToday);
}

// UTC so the server render and the first browser render agree.
export function defaultForm(): FormState {
  const today = utcToday();
  const depart = addDays(today, 21);
  return { from: [], to: [], depart, return: addDays(depart, 5), roundTrip: true, adults: 1, cabin: "ECONOMY", stops: "ANY", bags: 0, nearby: true, flexible: true, split: true };
}

export function toQuery(f: FormState) {
  return {
    from: f.from,
    to: f.to,
    depart: f.depart,
    return: f.roundTrip ? f.return : null,
    cabin: f.cabin,
    stops: f.stops,
    adults: f.adults,
    bags: f.bags,
    nearby: f.nearby,
    flexible: f.flexible,
    split: f.split,
  };
}

const CABIN_LABEL: Record<Cabin, string> = { ECONOMY: "Economy", PREMIUM_ECONOMY: "Premium economy", BUSINESS: "Business", FIRST: "First" };
const STOP_LABEL: Record<MaxStops, string> = { ANY: "Any stops", "0": "Nonstop only", "1": "1 stop or fewer", "2": "2 stops or fewer" };

export function SearchForm({
  form,
  onChange,
  onSubmit,
  busy,
  filters = {},
}: {
  form: FormState;
  onChange: (f: FormState) => void;
  onSubmit: () => void;
  busy: boolean;
  /** Saved preference filters, so calendar fares match the real search. */
  filters?: Record<string, unknown>;
}) {
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => onChange({ ...form, [k]: v });
  const today = useToday();
  /** Half turns the swap arrow has made. */
  const [turns, setTurns] = useState(0);
  const ready = form.from.length > 0 && form.to.length > 0 && form.depart >= today && (!form.roundTrip || (form.return && form.return >= form.depart));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSubmit();
      }}
      className="rounded-2xl bg-card p-2"
    >
      <div className="flex items-center gap-1 px-1 pb-2 pt-1 max-sm:flex-col max-sm:items-stretch">
        <Segmented
          label="Trip"
          className="sm:mr-1"
          value={form.roundTrip ? "round" : "one"}
          onChange={(v) => onChange({ ...form, roundTrip: v === "round", return: v === "round" ? (form.return ?? addDays(form.depart, 5)) : form.return })}
          options={[
            ["round", "Round trip"],
            ["one", "One way"],
          ]}
        />
        <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] max-sm:-mx-3 max-sm:px-2">
        <Select look="pill" label="Travellers" value={form.adults} onChange={(v) => set("adults", v)} options={[1, 2, 3, 4, 5, 6].map((n) => [n, `${n} adult${n > 1 ? "s" : ""}`])} />
        <Select look="pill" label="Cabin" value={form.cabin} onChange={(v) => set("cabin", v)} options={Object.entries(CABIN_LABEL) as [Cabin, string][]} />
        <Select look="pill" label="Stops" value={form.stops} onChange={(v) => set("stops", v)} options={Object.entries(STOP_LABEL) as [MaxStops, string][]} />
        <Select look="pill" label="Checked bags" value={form.bags} onChange={(v) => set("bags", v)} options={[[0, "No checked bag"], [1, "1 checked bag"], [2, "2 checked bags"]]} />
        </div>
      </div>

      <div className="grid gap-2 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="relative grid gap-2 sm:grid-cols-2">
          <AirportField label="From" value={form.from} onChange={(v) => set("from", v)} placeholder="City or airport" />
          <AirportField label="To" value={form.to} onChange={(v) => set("to", v)} placeholder="City or airport" />
          <button
            type="button"
            aria-label="Swap from and to"
            title="Swap"
            onClick={() => {
              setTurns((n) => n + 1);
              onChange({ ...form, from: form.to, to: form.from });
            }}
            className="absolute left-1/2 top-1/2 z-10 flex size-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card text-mute hover:text-ink pointer-coarse:size-11 max-sm:left-auto max-sm:right-3 max-sm:translate-x-0"
          >
            <ArrowLeftRight size={15} className="transition-transform duration-(--spring-ms) ease-spring max-sm:hidden" style={{ transform: `rotate(${turns * 180}deg)` }} />
            <ArrowUpDown size={15} className="transition-transform duration-(--spring-ms) ease-spring sm:hidden" style={{ transform: `rotate(${turns * 180}deg)` }} />
          </button>
        </div>
        <DateRangeField
          depart={form.depart}
          ret={form.roundTrip ? form.return : null}
          roundTrip={form.roundTrip}
          today={today}
          onChange={(depart, ret) => onChange({ ...form, depart, return: form.roundTrip ? ret : form.return })}
          onRoundTrip={(rt) => onChange({ ...form, roundTrip: rt, return: rt ? (form.return && form.return >= form.depart ? form.return : addDays(form.depart, 5)) : form.return })}
          priceQuery={form.from.length && form.to.length ? { ...toQuery(form), ...filters } : null}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-2 pb-1 pt-3 max-sm:grid max-sm:grid-cols-2">
        <Toggle checked={form.nearby} onChange={(v) => set("nearby", v)} label="Nearby airports" hint="Also search airports within 150 km of yours" />
        <Toggle checked={form.flexible} onChange={(v) => set("flexible", v)} label="±3 days" hint="Check prices three days either side" />
        <Toggle checked={form.split} onChange={(v) => set("split", v)} label="Two one-ways" hint="Compare round trips with two separate one-way tickets" />
        <Button type="submit" size="lg" variant="primary" disabled={!ready || busy} className="ml-auto max-sm:col-span-2 max-sm:mt-2 max-sm:w-full">
          <Search size={17} />
          {busy ? "Searching…" : "Search flights"}
        </Button>
      </div>
    </form>
  );
}
