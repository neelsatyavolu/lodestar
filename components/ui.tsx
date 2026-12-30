"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Floating } from "./floating";
import { useGlide } from "./motion";

// Primitives from DESIGN.md: primary is ink, accent is the one blue action,
// ghost and outline are secondary, quiet is text. 36px tall, 44px on touch.

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "accent" | "ghost" | "outline" | "quiet"; size?: "lg" | "md" | "sm" };

export function Button({ variant = "ghost", size = "md", className = "", ...rest }: ButtonProps) {
  const base = "press inline-flex items-center justify-center gap-2 rounded-md font-medium disabled:text-stone disabled:cursor-default cursor-pointer whitespace-nowrap";
  const sizes = { lg: "h-11 px-5 text-[15px]", md: "h-9 px-4 text-sm pointer-coarse:h-11", sm: "h-8 px-3 text-[13px] pointer-coarse:h-11" }[size];
  const variants = {
    primary: "bg-primary text-primary-on hover:bg-primary-hover disabled:bg-elevated disabled:text-stone",
    accent: "bg-accent text-accent-on hover:bg-accent-hover disabled:bg-elevated disabled:text-stone",
    ghost: "bg-elevated text-ink hover:bg-hairline-strong",
    outline: "border border-hairline-strong text-ink hover:border-hairline-hover hover:bg-hover",
    quiet: "text-charcoal hover:bg-elevated hover:text-ink",
  }[variant];
  return <button className={`${base} ${sizes} ${variants} ${className}`} {...rest} />;
}

/** A square button holding one icon; `label` is its name. */
export function IconButton({ label, className = "", size = "md", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: "md" | "sm" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`press inline-flex ${size === "sm" ? "size-8" : "size-9"} shrink-0 cursor-pointer items-center justify-center rounded-md text-mute hover:bg-elevated hover:text-ink disabled:cursor-default disabled:text-stone disabled:hover:bg-transparent pointer-coarse:size-11 ${className}`}
      {...rest}
    />
  );
}

export type State = "ok" | "warn" | "danger";
const DOT: Record<State, string> = { ok: "bg-ok", warn: "bg-warn", danger: "bg-danger" };

/** An 8px state dot. Green, yellow and red appear only here, always beside a label. */
export function StatusDot({ state, className = "" }: { state: State; className?: string }) {
  return <span className={`inline-block size-2 shrink-0 rounded-full ${DOT[state]} ${className}`} aria-hidden />;
}

/** A small label. "accent" is the one to notice; a dot marks a state. */
export function Pill({ children, tone = "neutral", dot, className = "" }: { children: ReactNode; tone?: "neutral" | "accent"; dot?: State; className?: string }) {
  const look = tone === "accent" ? "bg-tint text-accent" : "bg-elevated text-charcoal";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${look} ${className}`}>
      {dot && <StatusDot state={dot} className="!size-1.5" />}
      {children}
    </span>
  );
}

/** A switch with its label. */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      className={`group inline-flex h-8 cursor-pointer items-center gap-2 rounded-full text-[13px] pointer-coarse:h-11 ${checked ? "text-ink" : "text-mute hover:text-ink"}`}
    >
      <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors duration-150 ${checked ? "bg-accent" : "bg-hairline-hover"}`}>
        <span className={`absolute left-0.5 top-0.5 size-3.5 rounded-full bg-white transition-[translate,width] duration-(--spring-ms) ease-spring group-active:w-4 ${checked ? "translate-x-3 group-active:translate-x-2.5" : ""}`} />
      </span>
      {label}
    </button>
  );
}

/** A choice that is on or off, drawn as a chip. */
export function Chip({ on, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button
      type="button"
      className={`press inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] pointer-coarse:h-11 ${on ? "bg-primary font-medium text-primary-on" : "bg-elevated text-charcoal hover:bg-hairline-strong hover:text-ink"} ${className}`}
      {...rest}
    />
  );
}

/** One choice out of a few, side by side: the highlight glides to the new one. */
export function Segmented<T extends string>({ value, options, onChange, label, className = "" }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string; className?: string }) {
  const ref = useGlide<HTMLDivElement>();
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={`glide inline-flex rounded-full bg-elevated p-1 pointer-coarse:p-0.5 ${className}`}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          data-on={v === value ? "" : undefined}
          onClick={() => onChange(v)}
          className={`h-7 flex-1 cursor-pointer whitespace-nowrap rounded-full px-3.5 text-[13px] pointer-coarse:h-10 ${v === value ? "font-medium text-ink" : "text-mute hover:text-ink"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Closes on a press outside `root` or on Escape (which then doesn't reach a dialog around it). */
export function useDismiss(open: boolean, close: () => void) {
  const root = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && closeRef.current();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closeRef.current();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);
  return root;
}

const TRIGGER = {
  /** Looks like a field in a form. */
  field: "h-10 w-full justify-between rounded-md bg-deep px-3 text-[14px] text-ink hover:bg-elevated max-sm:h-12",
  /** A cell of a search form, with its label inside. */
  cell: "min-h-[76px] w-full justify-between rounded-lg bg-deep px-4 py-3 text-left text-[16px] text-ink hover:bg-elevated",
  /** A small pill in a toolbar. */
  pill: "h-8 rounded-full px-3 text-[13px] text-charcoal hover:bg-elevated hover:text-ink pointer-coarse:h-11",
};

/** A menu of choices for one value. Arrow keys move, Enter picks, typing jumps to a match. */
export function Select<T extends string | number>({ value, options, onChange, label, look = "field", align = "start", disabled }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string; look?: keyof typeof TRIGGER; align?: "start" | "end"; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useDismiss(open, () => setOpen(false));
  const id = useId();
  const current = options.findIndex(([v]) => v === value);

  const show = () => {
    setActive(Math.max(current, 0));
    setOpen(true);
  };
  /** Moves the highlight and keeps it in view; hovering doesn't scroll. */
  const move = (i: number) => {
    setActive(i);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    if (open && current >= 0) document.getElementById(`${id}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [open, current, id]);
  const choose = (i: number) => {
    if (options[i]) onChange(options[i][0]);
    setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "ArrowDown") move(Math.min(active + 1, options.length - 1));
    else if (e.key === "ArrowUp") move(Math.max(active - 1, 0));
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else if (e.key === "Tab") return setOpen(false);
    else if (e.key.length === 1) {
      const hit = options.findIndex(([, l]) => l.toLowerCase().startsWith(e.key.toLowerCase()));
      if (hit >= 0) move(hit);
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={`relative ${look === "pill" ? "inline-flex" : "w-full"}`}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap disabled:text-stone ${TRIGGER[look]} ${open && look === "pill" ? "bg-elevated text-ink" : ""}`}
      >
        {look === "cell" ? (
          <span>
            <span className="block text-[13px] leading-5 text-mute">{label}</span>
            <span className="mt-1 block leading-7">{options[current]?.[1]}</span>
          </span>
        ) : (
          (options[current]?.[1] ?? label)
        )}
        <ChevronDown size={14} className={`shrink-0 text-mute transition-transform duration-(--spring-ms) ease-spring ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <Floating open={open} anchor={root} align={align} className="max-w-[calc(100vw-24px)]">
        <ul id={id} role="listbox" aria-label={label} className="p-1">
          {options.map(([v, l], i) => (
            <li
              key={String(v)}
              id={`${id}-${i}`}
              role="option"
              aria-selected={v === value}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
              className={`flex h-9 cursor-pointer items-center justify-between gap-6 whitespace-nowrap rounded-sm px-2.5 text-[13px] pointer-coarse:h-11 ${i === active ? "bg-elevated text-ink" : "text-body"}`}
            >
              {l}
              <Check size={14} className={v === value ? "text-accent" : "invisible"} aria-hidden />
            </li>
          ))}
        </ul>
      </Floating>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-card ${className}`}>{children}</div>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-hairline-strong border-t-current ${className}`} aria-hidden />;
}
