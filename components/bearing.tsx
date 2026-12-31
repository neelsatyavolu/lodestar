import { useEffect, useRef, useState } from "react";
import { canAnimate, SPRING } from "./motion";
import { STAR_PATH } from "./mark";

// The bearing line (DESIGN.md): a line from one place to another with the star
// on it. Behind the search form it shows the route being typed; while a search
// runs the star travels along it.

const ARC = "M26 168 C130 18 350 18 454 168";
/** Plan tries several ways at once: the same start, other places to land. */
const FAN = ["M26 168 C110 70 210 50 318 74", "M26 168 C130 112 270 104 382 128"];
/** Where the star waits: just past the top of the arc. */
const REST = 58;

type Props = {
  /** Under each end; an empty one shows its hint, dimmed. */
  from: string;
  to: string;
  hints?: [string, string];
  busy: boolean;
  /** Dots along the line, for the nights of a stay. */
  marks?: number;
  fan?: boolean;
  className?: string;
};

export function Bearing({ from, to, hints = ["From", "To"], busy, marks = 0, fan = false, className = "" }: Props) {
  const star = useRef<SVGGElement>(null);
  const line = useRef<SVGPathElement>(null);
  const set = Boolean(from && to);
  // Once: a tab that is hidden and shown again would otherwise replay it.
  const [opened, setOpened] = useState(false);
  const route = useRef(`${from}-${to}`);

  // A new route draws itself, and the star runs out along it to its place. Not on mount, when the
  // server's copy is already on screen, nor for half a route (the saved home airport filling in).
  useEffect(() => {
    const next = `${from}-${to}`;
    if (route.current === next) return;
    route.current = next;
    if (!from || !to || !canAnimate()) return;
    line.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: "cubic-bezier(0.3, 0, 0.1, 1)" });
    star.current?.animate([{ offsetDistance: "0%" }, { offsetDistance: `${REST}%` }], { duration: 1100, easing: SPRING });
  }, [from, to]);

  useEffect(() => {
    if (!busy || !canAnimate()) return;
    const run = star.current?.animate([{ offsetDistance: "0%", opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.88 }, { offsetDistance: "100%", opacity: 0 }], { duration: 1900, iterations: Infinity, easing: "cubic-bezier(0.45, 0, 0.4, 1)" });
    return () => run?.cancel();
  }, [busy]);

  const end = (x: number, anchor: "start" | "end", text: string, hint: string) => (
    <text x={x} y={200} textAnchor={anchor} className={text ? "fill-ink text-[18px] font-semibold" : "fill-mute text-[15px]"}>
      {text || hint}
    </text>
  );
  const dotted = { fill: "none", stroke: "var(--line-3)", strokeWidth: 2.5, strokeLinecap: "round", strokeDasharray: "0.1 9" } as const;
  return (
    <svg viewBox="0 0 480 212" className={`w-full overflow-visible ${className}`} aria-hidden>
      {fan && FAN.map((d) => <path key={d} d={d} {...dotted} />)}
      {fan && [[318, 74], [382, 128]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="var(--stone)" />)}
      <path d={ARC} {...dotted} />
      <path ref={line} d={ARC} pathLength={1} strokeDasharray="1" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity={set ? 1 : 0} className="transition-opacity duration-300" />
      {Array.from({ length: marks }, (_, i) => (
        <circle key={i} r="4" fill="var(--canvas)" stroke="var(--ink)" strokeWidth="2.5" style={{ offsetPath: `path("${ARC}")`, offsetDistance: `${((i + 1) / (marks + 1)) * 100}%` }} />
      ))}
      <circle cx="26" cy="168" r="6" fill={from ? "var(--ink)" : "var(--stone)"} />
      <circle cx="454" cy="168" r="6" fill={to ? "var(--ink)" : "var(--stone)"} />
      {end(20, "start", from, hints[0])}
      {end(460, "end", to, hints[1])}
      <g ref={star} className={opened ? undefined : "set-out"} onAnimationEnd={() => setOpened(true)} style={{ offsetPath: `path("${ARC}")`, offsetDistance: `${REST}%`, offsetRotate: "0deg" }}>
        <circle r="24" fill="var(--canvas)" />
        <path d={STAR_PATH} transform="scale(1.9)" fill="var(--accent)" />
      </g>
    </svg>
  );
}

/** The same thing as a progress line: the star crossing from one side to the other for as long as work runs. */
export function BearingProgress({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-4 text-[13px] text-mute">
      <span className="relative block h-5 w-28 shrink-0 overflow-hidden" aria-hidden>
        <span className="absolute inset-x-1 top-1/2 h-px bg-hairline-hover" />
        <svg viewBox="-12 -12 24 24" className="absolute top-0 size-5 bg-canvas" style={{ offsetPath: 'path("M10 10 L102 10")', offsetRotate: "0deg", animation: "travel 1.7s cubic-bezier(0.45, 0, 0.4, 1) infinite alternate" }}>
          <path d={STAR_PATH} fill="var(--accent)" />
        </svg>
      </span>
      {label}
    </div>
  );
}

/** A flight as a short bearing line: a dot for each stop on the way. */
export function RouteLine({ stops, className = "" }: { stops: number; className?: string }) {
  const count = Math.min(stops, 3);
  return (
    <span className={`relative flex h-2 items-center ${className}`} aria-hidden>
      <span className="h-[1.5px] w-full rounded-full bg-hairline-hover" />
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="absolute size-[7px] -translate-x-1/2 rounded-full border-[1.5px] border-mute bg-card" style={{ left: `${((i + 1) / (count + 1)) * 100}%` }} />
      ))}
    </span>
  );
}
