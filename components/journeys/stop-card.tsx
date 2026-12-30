import { BedDouble, Car, ExternalLink, Footprints, Plane, StickyNote, Ticket, TrainFront, Trash2, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Item } from "@/lib/journeys/types";
import { legLabel, type Leg } from "@/lib/places/types";
import { Button, IconButton, Pill } from "../ui";
import { MoreMenu, type MenuItem } from "./collapsible";
import { photoUrl, useInView, usePlace } from "./place-cache";
import type { Pin } from "./pins";
import { deadline, errorText, patchItem, shortDate, time12, timeRange } from "./shared";
import { askConfirm } from "../confirm";

// The itinerary's building blocks: a stop (numbered pin, name, time, note,
// photo), a free-text note, the night's stay, and the drive to the next stop.

const KIND_ICON = { stay: BedDouble, flight: Plane, dining: UtensilsCrossed, activity: Ticket, transport: TrainFront, note: StickyNote } as const;

/** A map-pin teardrop in the day's colour with the stop's number; grey with the kind's icon when it isn't on the map. */
export function Teardrop({ pin, kind, dashed = false }: { pin?: Pin; kind: Item["kind"]; dashed?: boolean }) {
  const fill = pin?.color.fill ?? "var(--stone)";
  const ink = pin?.color.ink ?? "var(--ink)";
  const Icon = kind === "stay" || kind === "flight" || !pin ? KIND_ICON[kind] : null;
  return (
    <span className="relative inline-flex h-[30px] w-6 shrink-0 justify-center" aria-hidden title={pin ? undefined : "Not on the map yet"}>
      <svg viewBox="0 0 24 30" className="absolute inset-0 size-full">
        <path d="M12 29C12 29 22.5 18.6 22.5 11.5C22.5 5.7 17.8 1 12 1S1.5 5.7 1.5 11.5C1.5 18.6 12 29 12 29Z" fill={dashed ? "none" : fill} stroke={fill} strokeWidth={dashed ? 1.5 : 0} strokeDasharray={dashed ? "3 2" : undefined} />
      </svg>
      <span className="relative mt-[5px] text-[13px] font-bold leading-none" style={{ color: dashed ? fill : ink }}>
        {Icon ? <Icon size={11} /> : pin?.n}
      </span>
    </span>
  );
}

function statusPill(i: Item) {
  if (i.status === "booked") return <Pill dot="ok">Booked</Pill>;
  if (i.status === "cancelled") return <Pill dot="danger">Cancelled</Pill>;
  if (i.status === "suggested") return <Pill tone="accent">Idea</Pill>;
  if (i.details.reserve) {
    const due = deadline(i.details.bookBy);
    return <Pill dot={due?.tone ?? "warn"}>To book{i.details.bookBy ? ` · by ${shortDate(i.details.bookBy)}` : ""}</Pill>;
  }
  return null;
}

type StopProps = { item: Item; pin?: Pin; selected: boolean; onOpen: () => void; onChanged: (i: Item) => void; onRemoved: () => void };

export function StopCard({ item, pin, selected, onOpen, onChanged, onRemoved }: StopProps) {
  const [ref, seen] = useInView<HTMLLIElement>();
  const { place } = usePlace(item.details.placeId, seen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const suggested = item.status === "suggested";
  const cancelled = item.status === "cancelled";
  const when = timeRange(item);
  const sub = [place?.category ?? item.details.cuisine, item.kind === "flight" ? null : (item.details.address ?? item.place), item.confirmation ? `Conf. ${item.confirmation}` : null].filter(Boolean).join(" · ");
  const photo = place?.photos[0];

  const patch = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      onChanged(await patchItem(item.id, body));
      return true;
    } catch (err) {
      setError(errorText(err, "Couldn't update it."));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!suggested && !(await askConfirm(`Remove ${item.title}?`, "Remove"))) return;
    setBusy(true);
    try {
      await api(`/api/journeys/items/${item.id}`, { method: "DELETE" });
      onRemoved();
    } catch (err) {
      setError(errorText(err, "Couldn't remove it."));
      setBusy(false);
    }
  };

  const menu: MenuItem[] = [
    { label: "Edit", onSelect: () => setEditing(true) },
    ...(item.status === "planned" && !item.details.reserve ? [{ label: "Needs booking", onSelect: () => patch({ facts: { reserve: true } }) }] : []),
    ...(item.status === "planned" && item.details.reserve ? [{ label: "Doesn't need booking", onSelect: () => patch({ facts: { reserve: null, bookBy: null } }) }] : []),
    ...(item.status === "planned" ? [{ label: "Mark booked", onSelect: () => patch({ status: "booked" }) }] : []),
    ...(item.status === "booked" ? [{ label: "Mark cancelled", onSelect: () => patch({ status: "cancelled" }) }] : []),
    { label: "Remove", onSelect: remove, danger: true },
  ];

  return (
    <li
      ref={ref}
      id={`item-${item.id}`}
      onClick={onOpen}
      className={`group relative mb-2 flex cursor-pointer scroll-mt-36 gap-3.5 rounded-xl p-4 outline-2 -outline-offset-2 ${selected ? "bg-card outline-accent" : suggested ? "border border-dashed border-hairline-hover outline-transparent hover:bg-card" : "bg-card outline-transparent hover:bg-hover"}`}
    >
      <Teardrop pin={pin} kind={item.kind} dashed={suggested} />
      {editing ? (
        <StopEditor item={item} busy={busy} error={error} onCancel={() => (setEditing(false), setError(null))} onSave={async (body) => void ((await patch(body)) && setEditing(false))} />
      ) : (
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button type="button" onClick={(e) => (e.stopPropagation(), onOpen())} className={`cursor-pointer text-left text-[16px] font-semibold leading-snug tracking-[-0.01em] hover:underline ${cancelled ? "text-mute line-through" : "text-ink"}`}>
            {item.title}
          </button>
          {statusPill(item)}
        </div>
        {(when || sub) && (
          <p className="mt-0.5 truncate text-[14px] text-mute">
            {when && <span className="text-ink tnum">{when}</span>}
            {when && sub && " · "}
            {sub}
          </p>
        )}
        {(item.details.note || item.details.why) && <p className="mt-2 max-w-[62ch] whitespace-pre-line text-[14px] leading-relaxed text-body [text-wrap:pretty]">{item.details.note ?? item.details.why}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden" onClick={(e) => e.stopPropagation()}>
          {item.kind === "flight" && item.endTime && <span className="text-[13px] text-mute">{item.details.from && item.details.to ? `${item.details.from} → ${item.details.to}` : null}</span>}
          {suggested && (
            <>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch({ status: "planned" })}>
                Keep
              </Button>
              <Button size="sm" variant="quiet" disabled={busy} onClick={remove}>
                Dismiss
              </Button>
            </>
          )}
          {item.details.url && item.kind === "stay" && suggested && (
            <a href={item.details.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline">
              See prices <ExternalLink size={12} aria-hidden />
            </a>
          )}
        </div>
        {error && <p className="mt-1 text-[13px] text-danger">{error}</p>}
      </div>
      )}
      {photo && !editing && (
        // eslint-disable-next-line @next/next/no-img-element -- a redirect to Google's image host; next/image can't proxy it.
        <img src={photoUrl(photo, 320)} alt="" loading="lazy" className="aspect-square w-16 shrink-0 self-start rounded-lg bg-elevated object-cover sm:aspect-[4/3] sm:w-32" />
      )}
      {!suggested && !editing && (
        <div onClick={(e) => e.stopPropagation()} className="-mr-2 -mt-1.5 shrink-0 self-start">
          <MoreMenu items={menu} label={`Actions for ${item.title}`} />
        </div>
      )}
    </li>
  );
}

/** The card's title and note, edited in place. The note is what shows under the title. */
function StopEditor({ item, busy, error, onSave, onCancel }: { item: Item; busy: boolean; error: string | null; onSave: (body: { title?: string; note?: string | null }) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(item.title);
  const was = item.details.note ?? item.details.why ?? "";
  const [note, setNote] = useState(was);
  const save = () => {
    const body: { title?: string; note?: string | null } = {};
    if (title.trim() && title.trim() !== item.title) body.title = title.trim();
    if (note.trim() !== was) body.note = note.trim() || null;
    return Object.keys(body).length ? onSave(body) : onCancel();
  };
  return (
    <form className="min-w-0 flex-1 space-y-2" onClick={(e) => e.stopPropagation()} onSubmit={(e) => (e.preventDefault(), save())} onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" maxLength={160} autoFocus className="h-10 w-full rounded-md border border-hairline-strong bg-deep px-3 text-[15px] font-semibold text-ink outline-none focus:border-accent" />
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Note"
        rows={Math.min(8, Math.max(3, note.split("\n").length + 1))}
        maxLength={2000}
        placeholder="What to order, who's coming, how to get there"
        className="w-full resize-y rounded-md border border-hairline-strong bg-deep px-3 py-2 text-[15px] leading-relaxed text-body outline-none placeholder:text-mute focus:border-accent"
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" variant="primary" type="submit" disabled={busy}>
          Save
        </Button>
        <Button size="sm" variant="quiet" type="button" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Free text in a day: a drive, a tip, free time. It sits between stops by its time and isn't one itself, so the drive between them still shows. */
export function NoteCard({ item, onOpen, onRemoved, inLeg = false }: { item: Item; onOpen: () => void; onRemoved: () => void; inLeg?: boolean }) {
  const card = <NoteBody item={item} onOpen={onOpen} onRemoved={onRemoved} />;
  if (!inLeg) return <li>{card}</li>;
  // Between two stops: the drive's dashed line keeps going past the note to the next stop, and the note sits beside it.
  return (
    <li className="relative pl-10">
      <span className="absolute -top-3 -bottom-2 left-[27px] border-l border-dashed border-hairline-hover" aria-hidden />
      {card}
    </li>
  );
}

function NoteBody({ item, onOpen, onRemoved }: { item: Item; onOpen: () => void; onRemoved: () => void }) {
  const when = timeRange(item);
  return (
    <div onClick={onOpen} className="group mb-2 flex cursor-pointer gap-3.5 rounded-xl bg-elevated p-4 hover:bg-hover">
      <StickyNote size={16} className="mt-0.5 shrink-0 text-mute" aria-hidden />
      <div className="min-w-0 flex-1 text-[14px] leading-relaxed">
        <p className="text-ink">
          {when && <span className="tnum mr-2 text-[13px] text-mute">{when}</span>}
          {item.title}
        </p>
        {item.details.note && <p className="max-w-[60ch] whitespace-pre-line text-body [text-wrap:pretty]">{item.details.note}</p>}
      </div>
      <IconButton
        label={`Remove note: ${item.title}`}
        onClick={async (e) => {
          e.stopPropagation();
          if (!(await askConfirm("Delete this note?", "Delete note", item.title))) return;
          await api(`/api/journeys/items/${item.id}`, { method: "DELETE" }).then(onRemoved, () => {});
        }}
        className="-my-1.5 -mr-2 hover:text-danger"
      >
        <Trash2 size={15} />
      </IconButton>
    </div>
  );
}

/** The night's stay at the top of a day, marked when you check in or out that day. */
export function StayRow({ stay, date, onOpen }: { stay: Item; date: string; onOpen: () => void }) {
  const label = stay.startDate === date ? `Check in${stay.startTime ? ` ${time12(stay.startTime)}` : ""}` : stay.endDate === date ? `Check out${stay.endTime ? ` ${time12(stay.endTime)}` : ""}` : null;
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-center gap-3.5 rounded-lg px-4 py-2.5 text-left hover:bg-elevated pointer-coarse:min-h-11">
        <BedDouble size={18} className="mx-[3px] shrink-0 text-mute" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[14px] text-body">{stay.title}</span>
        {label && <span className="shrink-0 text-[13px] text-mute">{label}</span>}
      </button>
    </li>
  );
}

/** "7 min · 2.8 mi" with a car, or a walker under a kilometre. */
export function LegRow({ leg, directions }: { leg: Leg | undefined | null; directions: string }) {
  const Icon = leg && leg.meters < 1000 ? Footprints : Car;
  return (
    <li className="flex items-center gap-2 pb-2 pl-[27px] text-[13px] text-mute">
      <span className="h-7 border-l border-dashed border-hairline-hover" aria-hidden />
      <Icon size={14} className="ml-4 shrink-0 text-mute" aria-hidden />
      {leg && <span className="tnum">{legLabel(leg)}</span>}
      <a href={directions} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-mute hover:text-ink pointer-coarse:min-h-11">
        Directions <ExternalLink size={11} aria-hidden />
      </a>
    </li>
  );
}
