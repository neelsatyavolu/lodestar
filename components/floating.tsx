import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { usePresence } from "./motion";

const GAP = 6;
const EDGE = 12;

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Props = {
  open: boolean;
  /** What it opens from: the panel lines up with this element and grows out of it. */
  anchor: RefObject<HTMLElement | null>;
  align?: "start" | "end" | "center";
  /** At least as wide as the anchor (menus), exactly as wide (suggestions under a field), or its own width. */
  fit?: "min" | "match" | "own";
  className?: string;
  children: ReactNode;
};

/**
 * A panel in the browser's top layer, so no scroll area or dialog clips it.
 * Opens below its anchor, or above when there's more room there, always whole and inside
 * the window, and follows the anchor when the page scrolls. It stays a child of
 * the anchor's root in the DOM, so useDismiss sees presses inside it.
 */
export function Floating({ open, anchor, align = "start", fit = "min", className = "", children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = usePresence(open);

  useBrowserLayoutEffect(() => {
    const el = ref.current;
    if (!shown || !el) return;
    if (el.showPopover && !el.matches(":popover-open")) el.showPopover();
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      if (fit !== "own") el.style.setProperty(fit === "match" ? "width" : "min-width", `${a.width}px`);
      const below = vh - a.bottom - GAP - EDGE;
      const above = a.top - GAP - EDGE;
      el.style.maxHeight = "none";
      const natural = el.scrollHeight;
      const up = natural > below && above > below;
      const room = up ? above : below;
      // Too tall for either side: cover the anchor rather than cut the panel's end off.
      el.style.maxHeight = `${natural > room ? Math.min(natural + 2, vh - 2 * EDGE) : room}px`;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const wanted = align === "end" ? a.right - w : align === "center" ? a.left + a.width / 2 - w / 2 : a.left;
      el.style.left = `${Math.max(EDGE, Math.min(wanted, vw - w - EDGE))}px`;
      el.style.top = `${Math.max(EDGE, Math.min(up ? a.top - GAP - h : a.bottom + GAP, vh - h - EDGE))}px`;
      el.style.setProperty("--from", `${up ? "bottom" : "top"} ${align === "end" ? "right" : align === "center" ? "center" : "left"}`);
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(el);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      sized.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [shown, anchor, align, fit]);

  if (!shown) return null;
  return (
    <div
      ref={ref}
      popover="manual"
      data-leaving={open ? undefined : ""}
      style={{ position: "fixed", inset: "auto", margin: 0 } as CSSProperties}
      className={`pop z-50 overflow-auto rounded-lg border border-hairline bg-card p-0 text-ink ${className}`}
    >
      {children}
    </div>
  );
}
