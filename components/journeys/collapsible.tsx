import { ChevronDown, MoreHorizontal } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Floating } from "../floating";
import { Reveal } from "../motion";
import { IconButton, useDismiss } from "../ui";

// A heading you can fold away, with a "…" menu of actions, as Wanderlog's
// Overview sections and itinerary days work.

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean };

export function MoreMenu({ items, label }: { items: MenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  return (
    <div ref={root}>
      <IconButton label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <MoreHorizontal size={18} />
      </IconButton>
      <Floating open={open} anchor={root} align="end" fit="own" className="min-w-52">
        <ul role="menu" className="p-1.5">
          {items.map((m) => (
            <li key={m.label} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  m.onSelect();
                }}
                className={`block w-full cursor-pointer rounded-md px-3 py-2 text-left text-[14px] hover:bg-elevated pointer-coarse:py-3 ${m.danger ? "text-danger" : "text-body hover:text-ink"}`}
              >
                {m.label}
              </button>
            </li>
          ))}
        </ul>
      </Floating>
    </div>
  );
}

type Props = {
  title: ReactNode;
  /** Under the title: a short summary, shown folded or open. */
  sub?: ReactNode;
  /** Right of the title, before the menu: a count, a drive time. */
  aside?: ReactNode;
  menu?: MenuItem[];
  /** The menu button's name, so an agent or screen reader can tell one section's menu from another's. */
  menuLabel?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export function Collapsible({ title, sub, aside, menu, menuLabel = "More actions", open, onToggle, children }: Props) {
  const panel = useId();
  return (
    <section>
      <div className="flex items-start gap-1">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panel} className="group flex min-w-0 flex-1 cursor-pointer items-start text-left pointer-coarse:min-h-11">
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-[20px] font-semibold leading-8 tracking-[-0.02em] text-ink sm:text-[22px]">
              <span className="min-w-0">{title}</span>
              <ChevronDown size={18} className={`shrink-0 text-stone transition-[rotate,color] duration-(--spring-ms) ease-spring group-hover:text-ink ${open ? "" : "-rotate-90"}`} aria-hidden />
            </span>
            {sub && <span className="mt-0.5 block text-[14px] leading-relaxed text-mute [text-wrap:pretty]">{sub}</span>}
          </span>
        </button>
        {aside && <div className="shrink-0 pt-1.5">{aside}</div>}
        {menu && menu.length > 0 && (
          <div className="-mr-2 -mt-0.5">
            <MoreMenu items={menu} label={menuLabel} />
          </div>
        )}
      </div>
      <Reveal open={open} id={panel}>
        <div className="pt-4">{children}</div>
      </Reveal>
    </section>
  );
}
