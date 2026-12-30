import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Segmented } from "./ui";

// System, light or dark. The choice lives on <html data-theme> and in
// localStorage; layout.tsx applies it before first paint.

type Theme = "system" | "light" | "dark";
const ORDER: Theme[] = ["system", "light", "dark"];
const EVENT = "lodestar-theme";

function read(): Theme {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function apply(t: Theme) {
  const root = document.documentElement;
  if (t === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", t);
  try {
    if (t === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", t);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  window.dispatchEvent(new Event(EVENT));
}

const ICON = { system: Monitor, light: Sun, dark: Moon };

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  return (
    <Segmented
      label="Theme"
      className="w-full"
      value={theme}
      onChange={apply}
      options={ORDER.map((t) => {
        const Icon = ICON[t];
        return [
          t,
          <span key={t} className="inline-flex items-center gap-1.5 align-middle capitalize">
            <Icon size={14} aria-hidden /> {t}
          </span>,
        ];
      })}
    />
  );
}
