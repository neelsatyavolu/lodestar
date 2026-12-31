import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

// Movement for the whole app (DESIGN.md, Motion). Everything here does nothing
// under Reduce Motion, and the end state is always the plain render, so a
// skipped animation never hides or misplaces anything.

/** --spring from globals.css, for the Web Animations API, which can't read custom properties. */
export const SPRING =
  "linear(0, 0.0503, 0.1665, 0.3098, 0.4554, 0.5889, 0.7032, 0.796, 0.868, 0.9213, 0.9591, 0.9846, 1.0005, 1.0096, 1.014, 1.0152, 1.0145, 1.0127, 1.0105, 1.0083, 1.0063, 1.0046, 1.0031, 1.002, 1.0012, 1.0006, 1.0002, 1, 1)";
export const SPRING_MS = 420;
/** --leave from globals.css. */
const LEAVE = "cubic-bezier(0.4, 0, 1, 1)";
const LEAVE_MS = 130;
const FOLD_MS = 200;

export function canAnimate(): boolean {
  return typeof Element !== "undefined" && typeof Element.prototype.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// useLayoutEffect warns while server rendering; the server has nothing to move.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** For scrollTo and scrollIntoView: a jump under Reduce Motion, which the browser doesn't apply to them itself. */
export function scrollBehavior(): ScrollBehavior {
  return canAnimate() ? "smooth" : "auto";
}

type Box = { left: number; top: number; width: number };

/** One highlight that travels: the `[data-on]` child's `::before` starts where the last one's was. Use with the `glide` class. */
export function useGlide<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  const last = useRef<HTMLElement | null>(null);
  const run = useRef<{ animation: Animation; start: Box } | null>(null);
  // Every render: which child is on is only known from the DOM, and one query is cheap.
  useBrowserLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLElement>(":scope > [data-on]") ?? null;
    const from = last.current;
    last.current = on;
    if (!on || !from || on === from || !from.isConnected || !canAnimate()) return;
    // Read before measuring: once styles update, the old marker is gone and so is its progress.
    const left = 1 - (run.current?.animation.effect?.getComputedTiming().progress ?? 1);
    const a = from.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (!a.width || !b.width) return;
    // Still on its way: carry on from where it had got to.
    const s = run.current?.start ?? { left: 0, top: 0, width: 0 };
    const start = { left: a.left + s.left * left - b.left, top: a.top + s.top * left - b.top, width: a.width + s.width * left };
    const animation = on.animate(
      [
        { translate: `${start.left}px ${start.top}px`, width: `${start.width}px` },
        { translate: "0px 0px", width: `${b.width}px` },
      ],
      { duration: SPRING_MS, easing: SPRING, pseudoElement: "::before" },
    );
    run.current = { animation, start: { ...start, width: start.width - b.width } };
  });
  return ref;
}

type Row = { el: HTMLElement; top: number; height: number };

const keyed = (list: HTMLElement) => ([...list.children] as HTMLElement[]).filter((el) => el.dataset.key);
const measure = (list: HTMLElement) => new Map<string, Row>(keyed(list).map((el) => [el.dataset.key!, { el, top: el.offsetTop, height: el.offsetHeight }]));

/** How far a move still running has left to go. */
const underway = (el: HTMLElement) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "") || 0;

/** A lifeless copy of a removed row slides out to the side, and the gap it leaves closes behind it. */
function foldAway(list: HTMLElement, row: Row, before: Element | null) {
  const without = list.offsetHeight;
  const copy = row.el.cloneNode(true) as HTMLElement;
  for (const el of [copy, ...copy.querySelectorAll("[id]")]) el.removeAttribute("id");
  copy.removeAttribute("data-key");
  copy.style.height = `${row.height}px`;
  const slot = document.createElement(row.el.tagName);
  slot.inert = true;
  slot.dataset.gone = row.el.dataset.key;
  slot.setAttribute("aria-hidden", "true");
  Object.assign(slot.style, { height: "0px", overflow: "visible clip" });
  slot.append(copy);
  list.insertBefore(slot, before);
  // What the list's own dividers and gaps add around the slot, so taking it out moves nothing.
  const extra = list.offsetHeight - without;
  copy.animate([{}, { opacity: 0, translate: "32px 0" }], { duration: 180, easing: LEAVE, fill: "forwards" });
  slot.animate(
    [
      { height: `${row.height - slot.offsetHeight}px`, marginTop: "0px" },
      { height: "0px", marginTop: `${-extra}px` },
    ],
    { duration: SPRING_MS, delay: 90, easing: SPRING, fill: "both" },
  );
  // A timer, not `finished`: a hidden window never finishes its animations.
  setTimeout(() => slot.remove(), SPRING_MS + 90);
}

/** Slides a list's children (each with a `data-key`) to their new places when they are re-sorted, added or removed. */
export function useShuffle<T extends HTMLElement>(order: string): RefObject<T | null> {
  const ref = useRef<T>(null);
  const rows = useRef(new Map<string, Row>());
  useBrowserLayoutEffect(() => {
    const list = ref.current;
    const had = rows.current;
    if (!list) {
      rows.current = new Map();
      return;
    }
    // A row that is back takes its place again; its copy doesn't finish leaving beside it.
    const keys = new Set(keyed(list).map((el) => el.dataset.key));
    for (const slot of list.querySelectorAll<HTMLElement>(":scope > [data-gone]")) if (keys.has(slot.dataset.gone)) slot.remove();
    const now = measure(list);
    if (had.size && canAnimate()) {
      const gone = [...had.keys()].filter((key) => !now.has(key));
      // With no rows left, what replaces the list is already there.
      if (gone.length === 1 && now.size && now.size === had.size - 1) {
        const old = [...had.keys()];
        const next = old[old.indexOf(gone[0]) + 1];
        const after = next === undefined ? [...now.values()].at(-1)!.el.nextElementSibling : now.get(next)!.el;
        foldAway(list, had.get(gone[0])!, after);
      } else {
        for (const [key, { el, top }] of now) {
          const was = had.get(key);
          if (!was) {
            el.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, offset: 0.35 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
            continue;
          }
          if (was.top === top) continue;
          // Rows from far away come in from the edge of the screen, not across the whole page.
          const shift = Math.max(-window.innerHeight, Math.min(window.innerHeight, was.top - top + underway(el)));
          el.animate([{ translate: `0 ${shift}px` }, { translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
        }
      }
    }
    rows.current = measure(list);
    // Rows also move when one of them unfolds; the next change starts from there.
    const resized = new ResizeObserver(() => {
      rows.current = measure(list);
    });
    resized.observe(list);
    return () => resized.disconnect();
  }, [order]);
  return ref;
}

/** Brings a container's children in one after another, once per `key`. Capped, so a long list never keeps anyone waiting. */
export function useCascade<T extends HTMLElement>(key: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  useBrowserLayoutEffect(() => {
    if (!ref.current || !canAnimate()) return;
    [...ref.current.children].slice(0, 12).forEach((el, i) =>
      el.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, offset: 0.35 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, delay: i * 10, easing: SPRING, fill: "backwards" }),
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
    ref.current?.animate([{ opacity: 0, translate: `${index > from ? 16 : -16}px 0` }, { opacity: 1, offset: 0.35 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
  }, [index]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Unfolds and folds its children. They stay mounted until the fold ends, and are out of reach while closed. */
export function Reveal({ open, children, className = "", id }: { open: boolean; children: ReactNode; className?: string; id?: string }) {
  const mounted = usePresence(open, FOLD_MS);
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
    if (changed && canAnimate()) ref.current?.animate([{ opacity: 0, translate: `0 ${up ? 8 : -8}px` }, { opacity: 1, offset: 0.35 }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
  }, [value]);
  return (
    <span ref={ref} className={`inline-block tnum ${className}`}>
      {children}
    </span>
  );
}
