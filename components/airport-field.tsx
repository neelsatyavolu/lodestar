import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Floating } from "./floating";
import { AirlineLogo } from "./logo";

type Suggestion = { code: string; label: string; detail: string };
type Kind = "airport" | "airline";

const SOURCES: Record<Kind, { url: (q: string) => string; codeLength: number; toSuggestions: (data: unknown) => Suggestion[] }> = {
  airport: { url: (q) => `/api/airports?q=${encodeURIComponent(q)}`, codeLength: 3, toSuggestions: (d) => d as Suggestion[] },
  airline: {
    url: (q) => `/api/airlines?q=${encodeURIComponent(q)}`,
    codeLength: 2,
    toSuggestions: (d) => (d as { code: string; name: string }[]).map((a) => ({ code: a.code, label: a.name, detail: a.code })),
  },
};

/** Chips for several codes, with type-ahead suggestions. Airports by default; airlines with kind="airline". */
export function AirportField({
  label,
  value,
  onChange,
  placeholder,
  kind = "airport",
  max = 4,
  bare = false,
}: {
  label: string;
  value: string[];
  onChange: (codes: string[]) => void;
  placeholder: string;
  kind?: Kind;
  max?: number;
  /** As an ordinary form field, for dialogs. */
  bare?: boolean;
}) {
  const MAX_CODES = max;
  const source = SOURCES[kind];
  const [text, setText] = useState("");
  const [fetched, setFetched] = useState<{ q: string; items: Suggestion[] }>({ q: "", items: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    const q = text.trim();
    if (!q) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api<unknown>(source.url(q), { signal: ctrl.signal })
        .then((data) => {
          setFetched({ q, items: source.toSuggestions(data) });
          setActive(0);
        })
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [text, source]);

  // The last answer stays up while the next one loads, so the list doesn't flicker between letters.
  const items = text.trim() ? fetched.items : [];
  // Enter only takes a row that answers what is typed now.
  const isFresh = fetched.q === text.trim();

  const add = (code: string) => {
    if (!value.includes(code) && value.length < MAX_CODES) onChange([...value, code]);
    setText("");
    setFetched({ q: "", items: [] });
    input.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open && isFresh && items[active]) {
      e.preventDefault();
      add(items[active].code);
    } else if (e.key === "Enter" && text.trim().length === source.codeLength && /^[a-z0-9]+$/i.test(text.trim())) {
      e.preventDefault();
      add(text.trim().toUpperCase());
    } else if (e.key === "Backspace" && !text && value.length) {
      onChange(value.slice(0, -1));
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={root} className={bare ? "min-w-0" : "min-w-0 cursor-text rounded-lg bg-deep px-4 py-3 hover:bg-elevated has-[input:focus]:bg-elevated"} onClick={() => input.current?.focus()}>
      <span className={`block text-[13px] ${bare ? "pb-1.5 font-medium text-charcoal" : "text-mute"}`}>{label}</span>
      <div
        className={`flex flex-wrap items-center gap-1.5 ${bare ? "min-h-10 rounded-md border border-hairline-strong bg-deep py-1 pl-3 pr-2 hover:border-hairline-hover has-[input:focus]:border-accent has-[input:focus]:bg-card pointer-coarse:min-h-12" : "mt-1 min-h-7"}`}
      >
        {value.map((code) => (
          <span key={code} className="pop-chip inline-flex items-center gap-0.5 rounded-sm bg-primary py-0.5 pl-2 pr-0.5 text-[14px] font-semibold text-primary-on">
            {code}
            <button type="button" aria-label={`Remove ${code}`} className="cursor-pointer rounded-sm p-1 opacity-60 hover:opacity-100 pointer-coarse:p-2" onClick={() => onChange(value.filter((c) => c !== code))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKey}
          placeholder={value.length ? (value.length < MAX_CODES ? "Add another" : "") : placeholder}
          disabled={value.length >= MAX_CODES}
          className={`min-w-20 flex-1 bg-transparent text-ink outline-none placeholder:text-mute focus-visible:outline-none! max-sm:text-[16px] ${bare ? "text-[14px]" : "text-[16px]"}`}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={label}
          autoComplete="off"
        />
      </div>
      <Floating open={open && items.length > 0} anchor={root} className="max-w-[min(420px,calc(100vw-24px))]">
        <ul id={listId} role="listbox" aria-label={label} className="p-1.5">
          {items.map((s, i) => (
            <li
              key={s.code}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                add(s.code);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-sm px-2.5 py-2 ${i === active ? "bg-elevated" : ""}`}
            >
              {kind === "airline" ? <AirlineLogo code={s.code} name={s.label} size={28} /> : <span className="w-11 shrink-0 text-[15px] font-semibold text-ink">{s.code}</span>}
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-medium text-ink">{s.label}</span>
                <span className="block truncate text-[12px] text-mute">{s.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </Floating>
    </div>
  );
}
