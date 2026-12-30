import { ArrowRight, Armchair, CalendarDays, CalendarRange, Car, ChevronDown, Hotel, MapPin, Moon, Plane, Repeat, Search, Split, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import type { Hack, HackKind } from "@/lib/hacks";
import type { Savings } from "@/lib/search";
import { day, money } from "@/lib/format";
import type { DayPrice } from "@/lib/types";
import { Reveal } from "./motion";
import { Spinner } from "./ui";

const ICON: Record<HackKind, typeof Plane> = {
  nearby: MapPin,
  flex: CalendarDays,
  split: Split,
  nonstop: Plane,
  ulcc: TriangleAlert,
  cabin: Armchair,
  position: Car,
  length: CalendarRange,
  group: Users,
  throwaway: Repeat,
  timing: Moon,
  stopover: Hotel,
};
const ACTION: Record<HackKind, string> = {
  nearby: "Show flight",
  flex: "Search these dates",
  split: "Show both tickets",
  nonstop: "Show flight",
  ulcc: "Show flight",
  cabin: "Search that cabin",
  position: "Search from there",
  length: "Search these dates",
  group: "Search one seat",
  throwaway: "Search the round trip",
  timing: "Show flight",
  stopover: "Show flight",
};

/** The deeper look for savings, run only when asked: it costs more Google pages than the search. */
export type SavingsCheck = { state: "idle" } | { state: "loading" } | { state: "done"; data: Savings } | { state: "error"; error: string };

function savingsNote(check: SavingsCheck): string | null {
  if (check.state === "error") return check.error;
  if (check.state !== "done") return null;
  if (!check.data.complete) return "Some of the extra searches didn't finish, so there may be more to find.";
  return check.data.hacks.length ? null : "Checked other cabins, airports and trip lengths. No more savings worth suggesting.";
}

/** Ways to pay less, biggest saving first. Each row says how much, what to do and the catch. */
export function HackCards({ hacks, onAction, check, busy, onCheck }: { hacks: Hack[]; onAction: (h: Hack) => void; check: SavingsCheck; busy: boolean; onCheck: () => void }) {
  const [all, setAll] = useState(false);
  const note = savingsNote(check);
  const canCheck = check.state === "idle" || check.state === "error" || (check.state === "done" && !check.data.complete);
  const look = () => {
    // Whatever it finds should be in view, not folded under "more".
    setAll(true);
    onCheck();
  };
  const row = (h: Hack) => <HackRow key={`${h.kind}-${h.title}`} hack={h} onAction={() => onAction(h)} />;
  return (
    <section aria-labelledby="hacks" className="rounded-xl bg-card px-2 pb-2 pt-4">
      <h2 id="hacks" className="px-3 pb-2 text-[17px] font-semibold tracking-[-0.01em] text-ink">
        Ways to pay less
      </h2>
      {hacks.slice(0, SHOWN).map(row)}
      <Reveal open={all}>{hacks.slice(SHOWN).map(row)}</Reveal>
      {hacks.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="flex h-10 w-full cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-mute hover:bg-hover hover:text-ink pointer-coarse:h-11">
          {all ? "Show fewer" : `${hacks.length - SHOWN} more`}
          <ChevronDown size={14} className={`transition-transform duration-(--spring-ms) ease-spring ${all ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
      <div role="status" className="px-3 text-[13px] text-mute">
        {check.state === "loading" && (
          <span className="flex h-10 items-center gap-2 pointer-coarse:h-11">
            <Spinner className="!size-3" /> Trying other cabins, airports and trip lengths
          </span>
        )}
        {note && <p className="py-2 leading-relaxed">{note}</p>}
      </div>
      {canCheck && (
        <button type="button" onClick={look} disabled={busy} className="flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-accent hover:bg-hover disabled:cursor-default disabled:text-stone disabled:hover:bg-transparent pointer-coarse:h-11">
          <Search size={14} aria-hidden /> {check.state === "idle" ? "Look for more savings" : "Try again"}
        </button>
      )}
    </section>
  );
}

const SHOWN = 3;

function HackRow({ hack: h, onAction }: { hack: Hack; onAction: () => void }) {
  const Icon = ICON[h.kind];
  return (
    <button type="button" onClick={onAction} className="group flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-3 text-left hover:bg-hover max-sm:flex-wrap">
      <Icon size={18} className={`mt-0.5 shrink-0 ${h.kind === "ulcc" ? "text-warn" : "text-mute"}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-ink">{h.title}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-mute">
          {h.detail}
          {h.caution && ` ${h.caution}`}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:pl-[30px]">
        {h.saving > 0 && <span className="text-[15px] font-semibold text-ink tnum">{money(h.saving)} less</span>}
        <span className="inline-flex items-center gap-1 text-[13px] text-accent">
          {ACTION[h.kind]}
          <ArrowRight size={13} className="transition-transform duration-(--spring-ms) ease-spring group-hover:translate-x-0.5" aria-hidden />
        </span>
      </span>
    </button>
  );
}

const STRIP_HEIGHT = "h-[178px]";

export function DateStrip({ days, selected, onPick, loading = false }: { days: DayPrice[]; selected: string; onPick: (d: DayPrice) => void; loading?: boolean }) {
  // Holds the chart's place while the calendar loads, so the flights below don't jump.
  if (loading) return <div className={`skeleton rounded-xl ${STRIP_HEIGHT}`} role="status" aria-label="Checking prices three days either side" />;
  if (days.length < 2) return null;
  const max = Math.max(...days.map((d) => d.price));
  const min = Math.min(...days.map((d) => d.price));
  return (
    <section aria-label="Prices on nearby dates" className={`rounded-xl bg-card px-2 pb-2 pt-4 ${STRIP_HEIGHT}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 pb-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">Nearby dates</h2>
        <span className="text-[13px] text-mute max-sm:hidden">Lowest fare leaving that day{days[0].return ? ", same trip length" : ""}</span>
      </div>
      <div className="flex items-end gap-1 overflow-x-auto [scrollbar-width:none]">
        {days.map((d, i) => {
          const isSel = d.depart === selected;
          const isMin = d.price === min;
          return (
            <button key={d.depart} type="button" onClick={() => onPick(d)} aria-pressed={isSel} className={`group flex min-w-[72px] flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-lg px-2 py-2 ${isSel ? "bg-elevated" : "hover:bg-hover"}`}>
              <span className={`text-[13px] tnum ${isMin ? "font-semibold text-accent" : isSel ? "font-semibold text-ink" : "text-body"}`}>{money(d.price)}</span>
              <span className="flex h-12 w-full max-w-16 items-end">
                <span
                  className={`bar w-full rounded-[5px] ${isMin ? "bg-accent" : isSel ? "bg-ink" : "bg-hairline-hover group-hover:bg-mute"}`}
                  style={{ height: `${max === min ? 60 : 25 + ((d.price - min) / (max - min)) * 75}%`, animationDelay: `${i * 28}ms` }}
                />
              </span>
              <span className={`whitespace-nowrap text-[13px] ${isSel ? "font-medium text-ink" : "text-mute"}`}>{day(d.depart).replace(",", "")}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
