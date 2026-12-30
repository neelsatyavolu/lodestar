import { AlertTriangle, BedDouble, CarFront, Info, MapPinned, Plane, Plus, Ticket, TrainFront, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { budget, issues, nights, toBook } from "@/lib/journeys/plan";
import type { Item, Kind, Note, TripDetail } from "@/lib/journeys/types";
import { AiButton, type Generator } from "./ai-draft";
import { Collapsible } from "./collapsible";
import { ItemRow } from "./item-row";
import { NotesSection } from "./notes-section";
import { amount, shortDate, today } from "./shared";
import type { Tab } from "./tabs";

// The trip at a glance, laid out like Wanderlog's Overview: reservations and
// budget up top, then what to sort out, notes, where you sleep, and places to
// visit, each foldable.

export type AddPreset = { kind: Exclude<Kind, "note">; title?: string };

type Props = {
  trip: TripDetail;
  gen: Generator;
  selectedId: string | null;
  onOpenItem: (id: string) => void;
  onTab: (t: Tab) => void;
  onAdd: (preset: AddPreset) => void;
  onNotes: (update: (n: Note[]) => Note[]) => void;
  onReplace: (i: Item) => void;
  onDrop: (id: string) => void;
};

const isCar = (i: Item) => i.kind === "transport" && /car|rental|hertz|avis|alamo|enterprise|national|budget|sixt/i.test(`${i.title} ${i.details.provider ?? ""}`);

const RESERVE: { label: string; icon: typeof Plane; preset: AddPreset; count: (items: Item[]) => number }[] = [
  { label: "Flight", icon: Plane, preset: { kind: "flight" }, count: (xs) => xs.filter((i) => i.kind === "flight").length },
  { label: "Stay", icon: BedDouble, preset: { kind: "stay" }, count: (xs) => xs.filter((i) => i.kind === "stay").length },
  { label: "Rental car", icon: CarFront, preset: { kind: "transport", title: "Rental car" }, count: (xs) => xs.filter(isCar).length },
  { label: "Transport", icon: TrainFront, preset: { kind: "transport" }, count: (xs) => xs.filter((i) => i.kind === "transport" && !isCar(i)).length },
  { label: "Activity", icon: Ticket, preset: { kind: "activity" }, count: (xs) => xs.filter((i) => i.kind === "activity").length },
  { label: "Dining", icon: UtensilsCrossed, preset: { kind: "dining" }, count: (xs) => xs.filter((i) => i.kind === "dining").length },
];

export function OverviewTab({ trip, gen, selectedId, onOpenItem, onTab, onAdd, onNotes, onReplace, onDrop }: Props) {
  const [open, setOpen] = useState({ sort: true, notes: true, lodging: true, places: true });
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const toggle = (k: keyof typeof open) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const found = issues(trip, today());
  const runs = nights(trip);
  const b = budget(trip);
  const booked = trip.items.filter((i) => i.status === "booked");
  const pending = toBook(trip.items).length;
  const totalNights = runs.reduce((n, r) => n + r.nights, 0);
  const places = trip.items.filter((i) => (i.kind === "activity" || i.kind === "dining") && (i.status === "suggested" || (i.status === "planned" && !i.startTime)));
  const warnings = found.filter((f) => f.level === "warn").length;

  return (
    <div className="space-y-10">
      <section aria-label="Bookings and budget" className="rounded-2xl bg-card p-2">
        <div className="flex flex-wrap gap-x-8 gap-y-4 px-4 pb-5 pt-4">
          <button type="button" onClick={() => onTab("bookings")} className="group cursor-pointer text-left">
            <span className="block text-[14px] text-mute group-hover:text-ink">Booked</span>
            <span className="block text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink tnum">{booked.length}</span>
          </button>
          <button type="button" onClick={() => onTab("book")} className="group cursor-pointer text-left">
            <span className="block text-[14px] text-mute group-hover:text-ink">To book</span>
            <span className="block text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink tnum">{pending}</span>
          </button>
          <button type="button" onClick={() => onTab("budget")} className="group cursor-pointer text-left">
            <span className="block text-[14px] text-mute group-hover:text-ink">Budget{b.total && b.perPerson ? `, ${amount(b.perPerson, b.currency)} each` : ""}</span>
            <span className="block text-[24px] font-semibold leading-8 tracking-[-0.025em] text-ink tnum">{b.total ? amount(b.total, b.currency) : "Nothing priced yet"}</span>
          </button>
        </div>
        <ul className="grid grid-cols-3 gap-1 sm:grid-cols-6" aria-label="Add a booking">
          {RESERVE.map((r) => {
            const n = r.count(booked);
            return (
              <li key={r.label}>
                <button type="button" onClick={() => onAdd(r.preset)} aria-label={`Add ${r.label.toLowerCase()}${n ? `, ${n} booked` : ""}`} className="press group flex h-[72px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg text-charcoal hover:bg-elevated hover:text-ink">
                  <span className="relative size-5">
                    <r.icon size={20} strokeWidth={1.75} className="absolute inset-0 transition-[opacity,scale] duration-(--spring-ms) ease-spring group-hover:scale-50 group-hover:opacity-0" aria-hidden />
                    <Plus size={20} className="absolute inset-0 scale-50 opacity-0 transition-[opacity,scale] duration-(--spring-ms) ease-spring group-hover:scale-100 group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="text-[13px]">{r.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {found.length > 0 && (
        <Collapsible title="To sort out" open={open.sort} onToggle={() => toggle("sort")} aside={warnings > 0 && <span className="tnum text-[14px] text-mute">{warnings}</span>}>
          <ul className="overflow-hidden rounded-xl bg-card py-1.5">
            {found.map((x, k) => {
              const Icon = x.level === "warn" ? AlertTriangle : Info;
              const row = (
                <>
                  <Icon size={15} className={`mt-0.5 shrink-0 ${x.level === "warn" ? "text-warn" : "text-mute"}`} aria-hidden />
                  <span className={`min-w-0 flex-1 text-[15px] [text-wrap:pretty] ${x.level === "warn" ? "text-ink" : "text-body"}`}>{x.text}</span>
                </>
              );
              return (
                <li key={k}>
                  {x.itemId ? (
                    <button type="button" onClick={() => onOpenItem(x.itemId!)} className="flex w-full cursor-pointer gap-3 px-5 py-2.5 text-left hover:bg-hover">
                      {row}
                      <span className="shrink-0 text-[14px] text-accent">Open</span>
                    </button>
                  ) : (
                    <div className="flex gap-3 px-5 py-2.5">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Collapsible>
      )}

      <Collapsible
        title="Notes"
        open={open.notes}
        onToggle={() => toggle("notes")}
        menu={[
          { label: "Add a note", onSelect: () => (setOpen((o) => ({ ...o, notes: true })), setEditingNote("new")) },
          { label: "Write notes with AI", onSelect: () => gen.run("notes") },
        ]}
      >
        <NotesSection journeyId={trip.id} notes={trip.notes} gen={gen} onNotes={onNotes} editing={editingNote} setEditing={setEditingNote} />
      </Collapsible>

      {runs.length > 0 && (
        <Collapsible
          title="Hotels and lodging"
          open={open.lodging}
          onToggle={() => toggle("lodging")}
          aside={<span className="tnum text-[14px] text-mute">{totalNights === 1 ? "1 night" : `${totalNights} nights`}</span>}
          menu={[
            { label: "Add a stay", onSelect: () => onAdd({ kind: "stay" }) },
            { label: "See it day by day", onSelect: () => onTab("itinerary") },
          ]}
        >
          <ol className="space-y-2">
            {runs.map((r) => (
              <li key={r.from}>
                <button
                  type="button"
                  onClick={() => (r.stay ? onOpenItem(r.stay.id) : onAdd({ kind: "stay" }))}
                  className={`flex w-full cursor-pointer items-center gap-4 rounded-xl px-5 py-3.5 text-left hover:bg-hover ${r.stay ? "bg-card" : "border border-dashed border-hairline-hover"}`}
                >
                  <span className={`shrink-0 ${r.stay ? "text-charcoal" : "text-stone"}`}>
                    <BedDouble size={20} strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[15px] font-medium ${r.stay ? "text-ink" : "text-body"}`}>{r.stay?.title ?? "No stay yet"}</span>
                    <span className={`block truncate text-[14px] ${r.stay ? "text-mute" : "text-accent"}`}>{r.stay ? [r.stay.place, r.stay.status === "booked" ? "Booked" : "Planned, not booked"].filter(Boolean).join(" · ") : "Add a place to stay"}</span>
                  </span>
                  <span className="tnum shrink-0 text-right text-[14px] text-ink">
                    {shortDate(r.from)} – {shortDate(r.to)}
                    <span className="block text-mute">{r.nights === 1 ? "1 night" : `${r.nights} nights`}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </Collapsible>
      )}

      <Collapsible
        title="Places to visit"
        open={open.places}
        onToggle={() => toggle("places")}
        aside={places.length > 0 && <span className="tnum text-[14px] text-mute">{places.length}</span>}
        menu={[
          { label: "Suggest places with AI", onSelect: () => gen.run("itinerary") },
          { label: "Add an activity", onSelect: () => onAdd({ kind: "activity" }) },
        ]}
      >
        {places.length ? (
          <ul className="space-y-2">
            {places.map((i) => (
              <ItemRow key={i.id} item={i} selected={i.id === selectedId} onOpen={() => onOpenItem(i.id)} onChanged={onReplace} onRemoved={() => onDrop(i.id)} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-card px-5 py-4">
            <MapPinned size={20} strokeWidth={1.75} className="shrink-0 text-mute" aria-hidden />
            <p className="min-w-52 flex-1 text-[14px] leading-relaxed text-body">Ideas without a time land here: places to eat and things to do you might fit in.</p>
            <AiButton gen={gen} part="itinerary" label="Suggest places" />
          </div>
        )}
      </Collapsible>
    </div>
  );
}
