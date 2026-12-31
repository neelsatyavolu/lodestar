import { useEffect, useRef } from "react";
import { byItinerary } from "@/lib/journeys/locate";
import type { Item } from "@/lib/journeys/types";
import { STAR_PATH } from "../mark";
import { SPRING, SPRING_MS, canAnimate } from "../motion";
import { isPinned } from "./pins";

// The trip as a chart: its real stops, where they are, joined in the order you
// reach them. It stands in for a cover photo, and is always drawn from the plan.

const W = 640;
const H = 280;
const PAD = 52;
const MAX_POINTS = 24;

type Point = { x: number; y: number };

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Up to 24 stops placed in the frame, north up; a far-off one (the airport at home) is left out. */
export function chartPoints(items: Item[]): Point[] {
  const stops = items.filter((i) => isPinned(i) && i.kind !== "flight" && i.status !== "suggested").sort(byItinerary);
  if (stops.length < 3) return [];
  const lat0 = median(stops.map((s) => s.details.lat!));
  const lng0 = median(stops.map((s) => s.details.lng!));
  const squeeze = Math.cos((lat0 * Math.PI) / 180);
  const all = stops.map((s) => ({ x: (s.details.lng! - lng0) * squeeze, y: lat0 - s.details.lat! }));
  const reach = median(all.map((p) => Math.hypot(p.x, p.y))) * 6 || 0.02;
  const near = all.filter((p) => Math.hypot(p.x, p.y) <= reach).slice(0, MAX_POINTS);
  const xs = near.map((p) => p.x);
  const ys = near.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - PAD * 2) / (x1 - x0 || 1e-6), (H - PAD * 2) / (y1 - y0 || 1e-6));
  const placed = near.map((p) => ({ x: Math.round(W / 2 + (p.x - (x0 + x1) / 2) * scale), y: Math.round(H / 2 + (p.y - (y0 + y1) / 2) * scale) }));
  // Two visits to one place are one dot.
  const distinct = placed.filter((p, i) => i === 0 || Math.hypot(p.x - placed[i - 1].x, p.y - placed[i - 1].y) > 9);
  return distinct.length < 3 ? [] : distinct;
}

export function TripChart({ items, className = "" }: { items: Item[]; className?: string }) {
  const line = useRef<SVGPathElement>(null);
  const star = useRef<SVGGElement>(null);
  const points = chartPoints(items);
  const plotted = points.length > 0;
  const d = plotted ? `M${points.map((p) => `${p.x} ${p.y}`).join("L")}` : `M90 206C210 60 430 60 550 206`;

  // The line runs through the stops once, and the star arrives with it.
  useEffect(() => {
    if (!canAnimate()) return;
    line.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1100, easing: "cubic-bezier(0.3, 0, 0.1, 1)" });
    star.current?.animate([{ opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1 }], { duration: SPRING_MS, delay: 700, easing: SPRING, fill: "backwards" });
  }, [d]);

  const end = plotted ? points.at(-1)! : { x: 320, y: 96.5 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className={`bg-tint ${className}`} aria-hidden>
      <path ref={line} d={d} pathLength={1} strokeDasharray="1" fill="none" stroke="var(--ink)" strokeOpacity={0.55} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      {(plotted ? points.slice(0, -1) : [{ x: 90, y: 206 }, { x: 550, y: 206 }]).map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 6 : 4.5} fill={i === 0 ? "var(--ink)" : "var(--tint)"} stroke="var(--ink)" strokeWidth="2" />
      ))}
      <g transform={`translate(${end.x} ${end.y})`}>
        <circle r="17" fill="var(--tint)" />
        <g ref={star}>
          <path d={STAR_PATH} transform="scale(1.45)" fill="var(--accent)" />
        </g>
      </g>
    </svg>
  );
}
