import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

// Movement for the whole app (DESIGN.md, Motion). Everything here does nothing
// under Reduce Motion, and the end state is always the plain render, so a
// skipped animation never hides or misplaces anything.

/** --spring from globals.css, for the Web Animations API, which can't read custom properties. */
export const SPRING =
  "linear(0, 0.0503, 0.1665, 0.3098, 0.4554, 0.5889, 0.7032, 0.796, 0.868, 0.9213, 0.9591, 0.9846, 1.0005, 1.0096, 1.014, 1.0152, 1.0145, 1.0127, 1.0105, 1.0083, 1.0063, 1.0046, 1.0031, 1.002, 1.0012, 1.0006, 1.0002, 1, 1)";
export const SPRING_MS = 420;
const LEAVE_MS = 130;

export function canAnimate(): boolean {
  return typeof Element !== "undefined" && typeof Element.prototype.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// useLayoutEffect warns while server rendering; the server has nothing to move.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** One highlight that travels: the `[data-on]` child's `::before` starts where the last one's was. Use with the `glide` class. */
export function useGlide<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  const last = useRef<HTMLElement | null>(null);
  // Every render: which child is on is only known from the DOM, and one query is cheap.
  useBrowserLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLElement>(":scope > [data-on]") ?? null;
    const from = last.current;
    last.current = on;
    if (!on || !from || on === from || !from.isConnected || !canAnimate()) return;
    const a = from.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (!a.width || !b.width) return;
    on.animate(
      [
        { translate: `${a.left - b.left}px ${a.top - b.top}px`, width: `${a.width}px` },
        { translate: "0px 0px", width: `${b.width}px` },
      ],
      { duration: SPRING_MS, easing: SPRING, pseudoElement: "::before" },
    );
  });
  return ref;
}

/** Slides a list's children (each with a `data-key`) to their new places when they are re-sorted, added or removed. */
export function useShuffle<T extends HTMLElement>(order: string): RefObject<T | null> {
  const ref = useRef<T>(null);
  const tops = useRef(new Map<string, number>());
  useBrowserLayoutEffect(() => {
    const children = [...(ref.current?.children ?? [])] as HTMLElement[];
    const next = new Map(children.map((el) => [el.dataset.key ?? "", el.offsetTop]));
    const had = tops.current;
    tops.current = next;
    if (!had.size || !canAnimate()) return;
    for (const el of children) {
      const top = el.offsetTop;
      const was = had.get(el.dataset.key ?? "");
      // Rows from far away come in from the edge of the screen, not across the whole page.
      const shift = was === undefined ? null : Math.max(-window.innerHeight, Math.min(window.innerHeight, was - top));
      if (shift === null) el.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, offset: 0.5 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
      else if (shift) el.animate([{ translate: `0 ${shift}px` }, { translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
    }
  }, [order]);
  return ref;
}

/** Brings a container's children in one after another, once per `key`. Capped, so a long list never keeps anyone waiting. */
export function useCascade<T extends HTMLElement>(key: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  useBrowserLayoutEffect(() => {
    if (!ref.current || !canAnimate()) return;
    [...ref.current.children].slice(0, 12).forEach((el, i) =>
      el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, offset: 0.5 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, delay: i * 28, easing: SPRING, fill: "backwards" }),
    );
  }, [key]);
  return ref;
}

/**
 * Content for the chosen tab: on a change it slides in from the side the new
 * tab is on. `index` is the tab's place in its row.
 */
export function Slide({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(index);
  useBrowserLayoutEffect(() => {
    const from = last.current;
    last.current = index;
    if (from === index || !canAnimate()) return;
    ref.current?.animate([{ opacity: 0, translate: `${index > from ? 28 : -28}px 0` }, { opacity: 1, offset: 0.4 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
  }, [index]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Unfolds and folds its children. They stay mounted until the fold ends, and are out of reach while closed. */
export function Reveal({ open, children, className = "", id }: { open: boolean; children: ReactNode; className?: string; id?: string }) {
  const mounted = usePresence(open, SPRING_MS);
  const [settled, setSettled] = useState(open);
  // Opens a frame after mounting, so there is a closed state to unfold from.
  const [shown, setShown] = useState(open);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setShown(open);
      if (!open) setSettled(false);
    });
    const done = open ? setTimeout(() => setSettled(true), SPRING_MS + 40) : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [open]);
  if (!mounted) return null;
  return (
    <div id={id} className="reveal" data-open={shown && open ? "" : undefined} data-settled={settled && open ? "" : undefined} inert={!open}>
      <div className={className}>{children}</div>
    </div>
  );
}

/** True while `open`, and for `ms` after it closes, so an exit can play. */
export function usePresence(open: boolean, ms = LEAVE_MS): boolean {
  const [held, setHeld] = useState(open);
  if (open && !held) setHeld(true);
  useEffect(() => {
    if (open || !held) return;
    const t = setTimeout(() => setHeld(false), canAnimate() ? ms : 0);
    return () => clearTimeout(t);
  }, [open, held, ms]);
  return open || held;
}

/** A number that rolls up or down when it changes, in the direction it changed. */
export function Tick({ value, children, className = "" }: { value: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(value);
  useBrowserLayoutEffect(() => {
    const up = value > last.current;
    const changed = value !== last.current;
    last.current = value;
    if (changed && canAnimate()) ref.current?.animate([{ opacity: 0, translate: `0 ${up ? 10 : -10}px` }, { opacity: 1, translate: "0 0" }], { duration: 320, easing: SPRING });
  }, [value]);
  return (
    <span ref={ref} className={`inline-block tnum ${className}`}>
      {children}
    </span>
  );
}
