import { Plane } from "lucide-react";
import type { ReactNode } from "react";
import { day } from "@/lib/format";
import { duration, type FlightEnd, type FlightView, type Tone } from "@/lib/journeys/flight-view";
import type { Item } from "@/lib/journeys/types";
import { AirlineLogo } from "../logo";
import { STAR_PATH } from "../mark";
import { CopyCode } from "./bookings-tab";
import { time12 } from "./shared";

// The Flights tab's card: both airports large with the bearing line between
// them, the star on it where the plane is, and what's happening now under it.

const TONE_BAR: Record<Tone, string> = { ok: "bg-ok/10 text-ok", warn: "bg-warn/10 text-warn", danger: "bg-danger/10 text-danger", idle: "bg-deep text-body" };
const LIVE_PHASES = new Set(["checkin", "boarding", "departed", "delayed"]);

export const clock = (t: string | null) => (t ? time12(t) : "—");

/** "Terminal 1 · Gate B12", or what's known of it. */
export function gateLine(e: FlightEnd): string | null {
  return [e.terminal ? `Terminal ${e.terminal}` : null, e.gate ? `Gate ${e.gate}` : null].filter(Boolean).join(" · ") || null;
}

function Ends({ e, align }: { e: FlightEnd; align: "left" | "right" }) {
  const right = align === "right";
  return (
    <div className={`min-w-0 ${right ? "text-right" : ""}`}>
      <div className="text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[40px]">{e.code ?? "—"}</div>
      {(e.city ?? e.name) && <div className="mt-1.5 truncate text-[14px] text-mute">{e.city ?? e.name}</div>}
      <div className="mt-3 whitespace-nowrap text-[20px] font-semibold leading-tight tracking-[-0.015em] text-ink tnum">
        {e.time ? clock(e.time) : <span className="text-[14px] font-normal tracking-normal text-mute">Time not saved</span>}
        {e.time && e.zone && <small className="ml-1.5 text-[13px] font-normal tracking-normal text-mute">{e.zone}</small>}
      </div>
      {e.was && <div className="text-[13px] text-mute line-through tnum">{clock(e.was)}</div>}
      <div className="mt-0.5 text-[13px] text-mute">{gateLine(e) ?? "Gate posted on travel day"}</div>
    </div>
  );
}

const ARC = "M8 58 Q120 -16 232 58";

/** The bearing line between the two airports, with the star where the plane is. */
function Track({ progress, label }: { progress: number; label: string | null }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="text-center">
      <svg viewBox="0 0 240 72" className="mx-auto w-full max-w-[300px] overflow-visible" aria-hidden>
        <path d={ARC} fill="none" stroke="var(--line-3)" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 6" />
        <path d={ARC} pathLength={100} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${pct} 200`} opacity={pct > 0 ? 1 : 0} />
        <circle cx="8" cy="58" r="4" fill="var(--ink)" />
        <circle cx="232" cy="58" r="4" fill={pct >= 100 ? "var(--ink)" : "var(--stone)"} />
        <g className="transition-[offset-distance] duration-700 ease-spring" style={{ offsetPath: `path("${ARC}")`, offsetDistance: `${pct || 50}%`, offsetRotate: "0deg" }}>
          <circle r="13" fill="var(--card)" />
          <path d={STAR_PATH} transform="scale(1.05)" fill="var(--accent)" />
        </g>
      </svg>
      {label && <div className="-mt-3 text-[13px] text-mute tnum">{label}</div>}
    </div>
  );
}

/** One line on what's happening, in the status colour. */
function liveLine(v: FlightView): ReactNode {
  const { from, to } = v;
  switch (v.phase) {
    case "booked":
    case "unknown":
      return null;
    case "scheduled":
      return from.gate ? `On time · Gate ${from.gate}` : "On time · the gate is posted on travel day";
    case "checkin":
      return `Check-in open${from.gate ? ` · Gate ${from.gate}` : ""}`;
    case "boarding":
      return `Boarding now${from.gate ? ` · Gate ${from.gate}` : ""}`;
    case "departed":
      return `In the air · lands ${clock(to.time)}${to.zone ? ` ${to.zone}` : ""}${to.gate ? ` at gate ${to.gate}` : ""}`;
    case "delayed":
      return `${v.status} · now leaves ${clock(from.time)}${from.gate ? ` from gate ${from.gate}` : ""}`;
    case "landed":
      return `Landed ${clock(to.time)}${to.baggage ? ` · bags on carousel ${to.baggage}` : ""}`;
    case "cancelled":
      return "Cancelled. Rebook with the airline.";
    case "diverted":
      return "Diverted. Check with the airline for where it's landing.";
  }
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-mute">{label}</dt>
      <dd className="mt-1 break-words text-[15px] font-medium text-ink tnum">{children}</dd>
    </div>
  );
}

const TONE_TEXT: Record<Tone, string> = { ok: "text-ok", warn: "text-warn", danger: "text-danger", idle: "text-body" };

export function StatusBadge({ v }: { v: FlightView }) {
  const dot = { ok: "bg-ok", warn: "bg-warn", danger: "bg-danger", idle: "bg-stone" }[v.tone];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium ${TONE_TEXT[v.tone]}`}>
      <span className={`size-2 rounded-full ${dot} ${LIVE_PHASES.has(v.phase) ? "motion-safe:animate-pulse" : ""}`} aria-hidden />
      {v.status}
    </span>
  );
}

const checked = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

type Props = { item: Item; v: FlightView; travelers: number | null; checkedAt: number | null; liveOn: boolean; onOpen: () => void };

export function FlightCard({ item, v, travelers, checkedAt, liveOn, onOpen }: Props) {
  const line = liveLine(v);
  const cancelled = v.phase === "cancelled";
  const foot = [v.shift ? `Clocks ${v.shift > 0 ? "go forward" : "go back"} ${Math.abs(v.shift / 60)} hr on landing.` : null, checkedAt ? `Live from AeroDataBox, checked ${checked(checkedAt)}.` : null].filter(Boolean).join(" ");
  return (
    <article className="overflow-hidden rounded-2xl bg-card" aria-label={`${v.airlineName} ${v.label}`}>
      <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-center gap-3 px-5 pb-3 pt-5 text-left hover:bg-hover sm:px-6">
        {v.airline ? (
          <AirlineLogo code={v.airline} name={v.airlineName} size={36} />
        ) : (
          <span className="grid size-9 place-items-center rounded-md bg-elevated text-charcoal">
            <Plane size={16} aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[16px] font-semibold tracking-[-0.01em] ${cancelled ? "text-mute line-through" : "text-ink"}`}>
            {v.airlineName} {v.label}
          </span>
          <span className="block truncate text-[13px] text-mute">{[day(v.from.date), v.aircraft].filter(Boolean).join(" · ")}</span>
        </span>
        <StatusBadge v={v} />
      </button>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 pb-6 pt-3 sm:grid-cols-[1fr_minmax(120px,1.3fr)_1fr] sm:items-start sm:px-6">
        <Ends e={v.from} align="left" />
        <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
          <Track progress={v.progress} label={v.phase === "departed" && v.to.time ? `Lands ${clock(v.to.time)}` : v.minutes ? duration(v.minutes) : null} />
        </div>
        <Ends e={v.to} align="right" />
      </div>

      {(line || (liveOn && !v.live && !cancelled)) && <p className={`mx-5 mb-5 rounded-lg px-4 py-3 text-[14px] sm:mx-6 ${line ? TONE_BAR[v.tone] : TONE_BAR.idle}`}>{line ?? "Live status, gate and delays show up within 30 days of the flight."}</p>}

      <dl className="mx-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-hairline py-5 sm:mx-6 sm:grid-cols-4">
        <Fact label="Confirmation">{item.confirmation ? <CopyCode code={item.confirmation} /> : "—"}</Fact>
        <Fact label="Travellers">{item.details.guests ?? travelers ?? "—"}</Fact>
        <Fact label={`Be at ${v.from.code ?? "the airport"} by`}>{v.from.beThere ? clock(v.from.beThere) : "—"}</Fact>
        <Fact label="Baggage">{v.to.baggage ? `Carousel ${v.to.baggage}` : "—"}</Fact>
      </dl>
      {foot && <p className="mx-5 pb-5 text-[13px] text-mute sm:mx-6">{foot}</p>}
    </article>
  );
}
