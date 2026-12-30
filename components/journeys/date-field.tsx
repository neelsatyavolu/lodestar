import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { addMonths, dayOfMonth, longLabel, monthGrid, monthLabel, monthStart, nightsBetween, shortLabel, type Iso } from "@/lib/calendar";
import { Floating } from "../floating";
import { Button, IconButton, useDismiss } from "../ui";

// The trip organizer's calendar: one date, or a start and end. Unlike the
// flight picker it allows past dates (past trips) and has no fare overlay.

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const today = () => new Date().toLocaleDateString("en-CA");

type Range = { start: Iso | null; end: Iso | null };

type CalendarProps = { value: Range; range: boolean; months: 1 | 2; min?: Iso; onPick: (day: Iso) => void; onDone: () => void };

function Calendar({ value, range, months, min, onPick, onDone }: CalendarProps) {
  const [view, setView] = useState<Iso>(monthStart(value.start ?? today()));
  const [hover, setHover] = useState<Iso | null>(null);
  const now = today();
  // While choosing the end, preview up to the hovered day.
  const end = value.end ?? (range && value.start && hover && hover > value.start ? hover : null);
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[14px] font-medium text-ink">{range ? (value.start && !value.end ? "Now pick the last day" : "Pick the first day") : "Pick a day"}</span>
        <div className="-mr-1 flex gap-1">
          <IconButton size="sm" label="Previous month" disabled={Boolean(min && view <= monthStart(min))} onClick={() => setView(addMonths(view, -1))}>
            <ChevronLeft size={18} />
          </IconButton>
          <IconButton size="sm" label="Next month" onClick={() => setView(addMonths(view, 1))}>
            <ChevronRight size={18} />
          </IconButton>
        </div>
      </div>
      <div className="flex gap-8" onMouseLeave={() => setHover(null)}>
        {(months === 2 ? [view, addMonths(view, 1)] : [view]).map((month, i) => (
          <div key={month} className={`min-w-0 flex-1 ${i === 1 ? "max-sm:hidden" : ""}`}>
            <div className="mb-2 text-center text-[14px] font-semibold text-ink">{monthLabel(month)}</div>
            <div className="grid grid-cols-7 text-center text-[13px] text-mute">
              {WEEKDAYS.map((w, k) => (
                <div key={k} className="pb-2">
                  {w}
                </div>
              ))}
            </div>
            <div role="grid" aria-label={monthLabel(month)} className="grid grid-cols-7 gap-y-1">
              {monthGrid(month)
                .flat()
                .map((day, k) => {
                  if (!day) return <div key={`e${k}`} />;
                  const isStart = day === value.start;
                  const isEnd = day === end;
                  const inside = Boolean(value.start && end && day > value.start && day < end);
                  return (
                    <div key={day} className={`${inside || (isStart && end && end !== day) || (isEnd && !isStart) ? "bg-tint" : ""} ${isStart ? "rounded-l-md" : ""} ${isEnd ? "rounded-r-md" : ""}`}>
                      <button
                        type="button"
                        aria-label={longLabel(day)}
                        disabled={Boolean(min && day < min)}
                        aria-pressed={isStart || isEnd}
                        onClick={() => onPick(day)}
                        onMouseEnter={() => setHover(day)}
                        className={`flex h-10 w-full cursor-pointer items-center justify-center rounded-md text-[14px] tnum disabled:cursor-default disabled:text-stone disabled:hover:bg-transparent pointer-coarse:h-11 ${isStart || isEnd ? "bg-primary font-medium text-primary-on" : "text-ink hover:bg-elevated"}`}
                      >
                        <span className={day === now && !isStart && !isEnd ? "underline decoration-accent decoration-2 underline-offset-4" : ""}>{dayOfMonth(day)}</span>
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between text-[13px] text-mute">
        <span>{range && value.start && value.end ? `${nightsBetween(value.start, value.end)} nights` : ""}</span>
        <Button size="sm" variant="primary" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

const FIELD = {
  field: "flex h-10 w-full cursor-pointer items-center gap-2 rounded-md border border-hairline-strong bg-deep px-3 text-left text-[14px] text-ink hover:border-hairline-hover max-sm:h-12",
  cell: "flex min-h-[76px] w-full cursor-pointer items-center gap-2 rounded-lg bg-deep px-4 py-3 text-left text-[16px] text-ink hover:bg-elevated",
  compact: "press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-charcoal hover:bg-elevated hover:text-ink pointer-coarse:h-11",
};

/**
 * One date. `compact` is a small text button for toolbars; `icon` replaces the
 * calendar icon.
 */
export function DateField({ value, onChange, placeholder = "Pick a day", label, compact = false, icon, min }: { value: Iso | null; onChange: (d: Iso) => void; placeholder?: string; label: string; compact?: boolean; icon?: ReactNode; min?: Iso }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  return (
    <div ref={root}>
      <button type="button" aria-label={value ? `${label}: ${shortLabel(value)}` : label} aria-expanded={open} onClick={() => setOpen(!open)} className={compact ? FIELD.compact : FIELD.field}>
        {icon ?? <CalendarDays size={15} className="shrink-0 text-mute" aria-hidden />}
        {compact ? <span>{label}</span> : <span className={value ? "tnum" : "text-mute"}>{value ? shortLabel(value) : placeholder}</span>}
      </button>
      <Floating open={open} anchor={root} align={compact ? "end" : "start"} fit="own" className="w-[min(330px,calc(100vw-24px))] !rounded-xl">
        <Calendar
          value={{ start: value, end: null }}
          range={false}
          months={1}
          min={min}
          onPick={(d) => {
            onChange(d);
            setOpen(false);
          }}
          onDone={() => setOpen(false)}
        />
      </Floating>
    </div>
  );
}

/** A first and last day, picked on one calendar. `cell` is the look inside a search form. */
export function DateRangeField({ start, end, onChange, label, look = "field", min }: { start: Iso | null; end: Iso | null; onChange: (start: Iso | null, end: Iso | null) => void; label: string; look?: "field" | "cell"; min?: Iso }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  const pick = (d: Iso) => {
    // First click (or a click before the start) begins a new range; the next one ends it.
    if (!start || end || d < start) return onChange(d, null);
    onChange(start, d);
    setOpen(false);
  };
  const text = start ? `${shortLabel(start)}${end && end !== start ? ` – ${shortLabel(end)}` : ""}` : "Add dates";
  return (
    <div ref={root}>
      <button type="button" aria-label={`${label}: ${text}`} aria-expanded={open} onClick={() => setOpen(!open)} className={FIELD[look]}>
        {look === "cell" ? (
          <span className="min-w-0">
            <span className="block text-[13px] leading-5 text-mute">{label}</span>
            <span className={`mt-1 block truncate leading-7 ${start ? "tnum" : "text-mute"}`}>{text}</span>
          </span>
        ) : (
          <>
            <CalendarDays size={15} className="shrink-0 text-mute" aria-hidden />
            <span className={start ? "tnum" : "text-mute"}>{text}</span>
          </>
        )}
      </button>
      <Floating open={open} anchor={root} fit="own" className="w-[min(640px,calc(100vw-24px))] !rounded-xl">
        <Calendar value={{ start, end }} range months={2} min={min} onPick={pick} onDone={() => setOpen(false)} />
      </Floating>
    </div>
  );
}
