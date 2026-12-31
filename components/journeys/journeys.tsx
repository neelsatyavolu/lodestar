import { ChevronDown, Download, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, post } from "@/lib/client";
import { toBook } from "@/lib/journeys/plan";
import type { Item } from "@/lib/journeys/types";
import type { Provider } from "../connect-ai";
import { Bearing } from "../bearing";
import { Floating } from "../floating";
import { Hero } from "../hero";
import { Reveal } from "../motion";
import { Button, IconButton, Select, Spinner, useDismiss } from "../ui";
import type { MenuItem } from "./collapsible";
import { EmailDialog, FlintDialog, WanderlogDialog } from "./connect-dialogs";
import { ItemRow } from "./item-row";
import { JourneyDetail } from "./journey-detail";
import { NewTripDialog, type DraftRequest } from "./quick-start";
import { countdown, dateRange, deadline, errorText, isPast, shortDate, tally, time12, travellers, type Overview, type PlanTrip } from "./shared";
import { useInView } from "./place-cache";
import { readLocation } from "./tabs";
import { CoverArt, useCover } from "./trip-cover";
import { TripChart } from "./trip-chart";

// Trips: every trip, past and upcoming, built mostly from confirmations that
// arrive by forwarding or through Flint. Plan shortlists with fare alerts sit
// below as "Watching fares".

type DialogName = "new" | "email" | "flint" | "wanderlog" | null;

/** The last trips loaded, so coming back to the tab shows them at once while they refresh. */
let remembered: { account: string; data: Overview } | null = null;

export function Journeys({ account, provider, onConnectAi, pairFlint, onPairShown, watching }: { account: string; provider: Provider | null; onConnectAi: () => void; pairFlint: boolean; onPairShown: () => void; watching: ReactNode }) {
  const [data, setData] = useState<Overview | null>(() => (remembered?.account === account ? remembered.data : null));
  const [error, setError] = useState<string | null>(null);
  // A reload with ?trip=<id> in the address lands back on that trip.
  const [openId, setOpenId] = useState<string | null>(() => readLocation().trip);
  const [autoDraft, setAutoDraft] = useState<{ id: string; draft: DraftRequest } | null>(null);
  const clearAutoDraft = useCallback(() => setAutoDraft(null), []);
  // Arriving from Flint's pairing link opens straight to the Connect Flint steps.
  const [dialog, setDialog] = useState<DialogName>(pairFlint ? "flint" : null);
  const [arrivedFromFlint] = useState(pairFlint);
  const [dialogKey, setDialogKey] = useState(0);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The provider the waiting mail was last read with; a newly connected AI tries again.
  const readWith = useRef<Provider | null>(null);

  const load = useCallback(
    () =>
      api<Overview>("/api/journeys")
        .then(setData)
        .catch((err) => setError(errorText(err, "Couldn't load your trips."))),
    [],
  );

  useEffect(() => {
    api<Overview>("/api/journeys")
      .then(setData)
      .catch((err) => setError(errorText(err, "Couldn't load your trips.")));
  }, []);

  useEffect(() => {
    if (data) remembered = { account, data };
  }, [account, data]);

  const show = useCallback((d: DialogName) => {
    setDialogKey((k) => k + 1);
    setDialog(d);
  }, []);

  useEffect(() => {
    if (pairFlint) onPairShown();
  }, [pairFlint, onPairShown]);

  const waiting = data?.mail.filter((m) => m.state === "needs_ai") ?? [];

  // Mail without booking markup is read by the traveller's AI here, on their visit.
  const readWaiting = useCallback(
    async (p: Provider) => {
      readWith.current = p;
      setReading(true);
      setNotice(null);
      let filed = 0;
      try {
        for (let round = 0; round < 4; round++) {
          const r = await post<{ read: number; filed: number; error: string | null }>("/api/journeys/read", { provider: p });
          filed += r.filed;
          if (r.error) setNotice(r.error);
          if (!r.read || r.error) break;
        }
      } catch (err) {
        setNotice(errorText(err, "Couldn't read your waiting emails."));
      } finally {
        setReading(false);
        if (filed) setNotice(`Added ${filed} ${filed === 1 ? "booking" : "bookings"} from your email.`);
        load();
      }
    },
    [load],
  );

  useEffect(() => {
    if (!provider || !waiting.length || readWith.current === provider) return;
    // Started from a timer so the effect itself sets no state.
    const t = setTimeout(() => readWaiting(provider), 0);
    return () => clearTimeout(t);
  }, [provider, waiting.length, readWaiting]);

  const updateJourney = useCallback((id: string, update: (j: PlanTrip) => PlanTrip) => setData((d) => (d ? { ...d, journeys: d.journeys.map((x) => (x.id === id ? update(x) : x)) } : d)), []);
  const [showPast, setShowPast] = useState(false);
  const opened = data?.journeys.find((j) => j.id === openId) ?? null;

  if (opened)
    return (
      <JourneyDetail
        key={opened.id}
        journey={opened}
        provider={provider}
        onConnectAi={onConnectAi}
        autoDraft={autoDraft?.id === opened.id ? autoDraft.draft : null}
        onAutoDraftStarted={clearAutoDraft}
        onBack={() => setOpenId(null)}
        onChanged={(update) => updateJourney(opened.id, update)}
        onDeleted={() => {
          setOpenId(null);
          load();
        }}
      />
    );

  const upcoming = (data?.journeys ?? []).filter((j) => !isPast(j));
  const past = (data?.journeys ?? []).filter((j) => isPast(j)).reverse();
  const failed = data?.mail.filter((m) => m.state === "failed") ?? [];

  const empty = data !== null && data.journeys.length === 0;

  const fileItem = async (item: Item, journeyId: string) => {
    try {
      await api(`/api/journeys/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ journeyId }) });
      load();
    } catch (err) {
      setError(errorText(err, "Couldn't move it."));
    }
  };

  const forgetMail = async (id: string) => {
    try {
      await api(`/api/journeys/mail/${id}`, { method: "DELETE" });
      setData((d) => (d ? { ...d, mail: d.mail.filter((m) => m.id !== id) } : d));
    } catch (err) {
      setError(errorText(err, "Couldn't remove it."));
    }
  };

  const start = (
    <>
      <Button size={empty ? "lg" : "md"} variant="primary" onClick={() => show("new")}>
        <Plus size={16} /> Plan a trip
      </Button>
      {!empty && <AddFrom items={[{ label: "Forward a confirmation", onSelect: () => show("email") }, { label: "Connect Flint", onSelect: () => show("flint") }, { label: "Import from Wanderlog", onSelect: () => show("wanderlog") }]} />}
    </>
  );

  return (
    <section className="pt-6 sm:pt-10">
      {empty ? (
        <Hero title="Your trips," second="day by day." actions={start} art={<Bearing from="" to="" hints={["", ""]} busy={false} />}>
          Plan any trip with what to book, a checklist and a budget. Bookings can file themselves from your email.
        </Hero>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-[clamp(32px,4.6vw,46px)] text-ink">Trips</h1>
          <div className="flex flex-wrap gap-2">{start}</div>
        </div>
      )}

      <div className="mt-6 space-y-11">
        {error && (
          <p role="alert" className="text-[14px] text-danger">
            {error}
          </p>
        )}
        {notice && <p className="rise rounded-xl bg-card px-5 py-3.5 text-[14px] text-ink">{notice}</p>}
        {!data && !error && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="skeleton h-[340px] rounded-2xl" />
            <div className="skeleton h-[340px] rounded-2xl max-sm:hidden" />
          </div>
        )}

        {(waiting.length > 0 || failed.length > 0) && (
          <div className="rounded-xl bg-card p-5 text-[15px]">
            {waiting.length > 0 &&
              (reading ? (
                <p className="flex items-center gap-2 text-body">
                  <Spinner /> Reading {waiting.length} {waiting.length === 1 ? "email" : "emails"} with your AI…
                </p>
              ) : provider ? (
                <p className="text-body">
                  {waiting.length} {waiting.length === 1 ? "email is" : "emails are"} waiting to be read.{" "}
                  <button type="button" onClick={() => readWaiting(provider)} className="cursor-pointer text-accent hover:underline">
                    Read now
                  </button>
                </p>
              ) : (
                <p className="text-body">
                  {waiting.length} {waiting.length === 1 ? "email has" : "emails have"} no booking details built in.{" "}
                  <button type="button" onClick={onConnectAi} className="cursor-pointer text-accent hover:underline">
                    Connect ChatGPT or Grok
                  </button>{" "}
                  to read {waiting.length === 1 ? "it" : "them"}.
                </p>
              ))}
            {[...waiting, ...failed].length > 0 && (
              <ul className="space-y-1 not-first:mt-2">
                {[...waiting, ...failed].map((m) => (
                  <li key={m.id} className="flex items-center gap-2 text-[14px] text-mute">
                    <span className="min-w-0 flex-1 truncate">
                      {m.subject || "(no subject)"} <span className="text-mute">· {m.sender}</span>
                      {m.state === "failed" && <span className="text-danger"> · {m.error ?? "Couldn't be read"}</span>}
                    </span>
                    <IconButton label={`Forget ${m.subject}`} onClick={() => forgetMail(m.id)} className="-mr-2 hover:text-ink">
                      <Trash2 size={15} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {data && data.unfiled.length > 0 && (
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Needs a trip</h2>
            <p className="mt-0.5 text-[14px] text-mute">These didn&apos;t clearly belong to one trip. Choose where they go.</p>
            <div className="mt-3 space-y-2">
              {data.unfiled.map((item) => (
                <div key={item.id} className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
                  <ul className="min-w-0 flex-1">
                    <ItemRow item={item} onChanged={() => load()} onRemoved={() => load()} />
                  </ul>
                  <div className="w-52 shrink-0 pt-3">
                    <Select label={`Trip for ${item.title}`} value="" onChange={(id) => id && fileItem(item, id)} options={[["", "Move to…"], ...data.journeys.filter((j) => !j.access).map((j): [string, string] => [j.id, j.title])]} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {upcoming.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2" aria-label="Upcoming trips">
            {upcoming.map((j, i) => (
              // An odd one out leads the list at full width, so no row is left half empty.
              <JourneyCard key={j.id} journey={j} wide={i === 0 && upcoming.length % 2 === 1} onOpen={() => setOpenId(j.id)} />
            ))}
          </ul>
        )}

        {empty && (
          <div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Already have bookings?</h2>
            <ul className="mt-2 divide-y divide-hairline">
              {[
                { title: "Forward a confirmation", body: "Send any flight, hotel or restaurant email to your private address.", act: () => show("email"), label: "Get the address" },
                { title: "Connect Flint", body: "New travel mail files itself, and the last year's comes in when you connect.", act: () => show("flint"), label: "Connect" },
                { title: "Bring Wanderlog trips", body: "Import past and upcoming trips with their flights, hotels and plans.", act: () => show("wanderlog"), label: "Import" },
              ].map((c) => (
                <li key={c.title} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                  <div className="min-w-60 flex-1">
                    <h3 className="text-[16px] font-medium text-ink">{c.title}</h3>
                    <p className="mt-0.5 text-[14px] text-mute">{c.body}</p>
                  </div>
                  <Button onClick={c.act}>{c.label}</Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {watching}

        {past.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowPast(!showPast)} aria-expanded={showPast} className="group flex cursor-pointer items-center gap-2 text-[20px] font-semibold tracking-[-0.02em] text-ink">
              Past trips <span className="font-normal text-mute tnum">{past.length}</span>
              <ChevronDown size={18} className={`text-stone transition-[rotate,color] duration-(--spring-ms) ease-spring group-hover:text-ink ${showPast ? "rotate-180" : ""}`} aria-hidden />
            </button>
            <Reveal open={showPast}>
              <ul className="-mx-3 pt-3">
                {past.map((j) => (
                  <li key={j.id}>
                    <button type="button" onClick={() => setOpenId(j.id)} className="flex w-full cursor-pointer items-center gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-card">
                      <TripChart items={j.items} className="h-12 w-[72px] shrink-0 rounded-md" />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{j.title}</span>
                      <span className="shrink-0 text-[14px] text-mute tnum">{dateRange(j.startDate, j.endDate)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        )}
      </div>

      <NewTripDialog
        key={`new-${dialogKey}`}
        open={dialog === "new"}
        onClose={() => setDialog(null)}
        provider={provider}
        onConnectAi={onConnectAi}
        onCreated={(id, draft) => {
          setDialog(null);
          if (draft) setAutoDraft({ id, draft });
          load().then(() => setOpenId(id));
        }}
      />
      <EmailDialog key={`email-${dialogKey}`} open={dialog === "email"} onClose={() => setDialog(null)} />
      <FlintDialog key={`flint-${dialogKey}`} open={dialog === "flint"} fromFlint={dialogKey === 0 && arrivedFromFlint} onClose={() => setDialog(null)} />
      <WanderlogDialog
        key={`wl-${dialogKey}`}
        open={dialog === "wanderlog"}
        onClose={() => setDialog(null)}
        onImported={(n) => {
          setDialog(null);
          setNotice(`Imported ${n} ${n === 1 ? "trip" : "trips"} from Wanderlog.`);
          load();
        }}
      />
    </section>
  );
}

/** The ways a trip comes in besides typing it. */
function AddFrom({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  return (
    <div ref={root}>
      <Button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <Download size={15} /> Bring in bookings
      </Button>
      <Floating open={open} anchor={root} align="end" className="min-w-60">
        <ul role="menu" className="p-1.5">
          {items.map((m) => (
            <li key={m.label} role="none">
              <button type="button" role="menuitem" onClick={() => (setOpen(false), m.onSelect())} className="block w-full cursor-pointer rounded-md px-3 py-2 text-left text-[14px] text-body hover:bg-elevated hover:text-ink pointer-coarse:py-3">
                {m.label}
              </button>
            </li>
          ))}
        </ul>
      </Floating>
    </div>
  );
}

function JourneyCard({ journey, wide, onOpen }: { journey: PlanTrip; wide: boolean; onOpen: () => void }) {
  const [ref, seen] = useInView<HTMLLIElement>();
  const photo = useCover(journey.destination, seen);
  const when = countdown(journey);
  const next = journey.items.find((i) => (i.status === "booked" || i.status === "planned") && i.startDate >= new Date().toLocaleDateString("en-CA"));
  const open = toBook(journey.items);
  const due = deadline(open[0]?.details.bookBy);
  return (
    <li ref={ref} className={wide ? "sm:col-span-2" : ""}>
      <button type="button" onClick={onOpen} className={`group flex size-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-card text-left hover:bg-hover ${wide ? "sm:grid sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}>
        <span className={`relative block w-full overflow-hidden bg-tint ${wide ? "h-44 sm:h-full sm:min-h-[260px]" : "h-44"}`}>
          <span className="absolute inset-0 transition-[scale] duration-700 ease-spring group-hover:scale-[1.03]">
            <CoverArt journey={journey} photo={photo} width={wide ? 1200 : 800} />
          </span>
        </span>
        <span className={`flex w-full flex-1 flex-col p-5 ${wide ? "sm:justify-center sm:p-8" : ""}`}>
          {when && <span className="text-[14px] font-medium text-accent">{when}</span>}
          <span className={`mt-0.5 font-semibold tracking-[-0.025em] text-ink [text-wrap:balance] ${wide ? "text-[24px] leading-tight sm:text-[32px]" : "text-[22px] leading-tight"}`}>{journey.title}</span>
          <span className="mt-1.5 text-[14px] text-mute tnum">{[dateRange(journey.startDate, journey.endDate), journey.travelers ? travellers(journey.travelers) : null].filter(Boolean).join(" · ")}</span>
          {journey.access && (
            <span className="text-[14px] text-mute">
              Shared by {journey.access.owner}, {journey.access.role === "editor" ? "you can edit" : "view only"}
            </span>
          )}
          <span className="mt-4 text-[14px] text-body">{tally(journey.items)}</span>
          {next && (
            <span className="mt-0.5 truncate text-[14px] text-body">
              Next: {next.title}
              {next.startTime ? ` at ${time12(next.startTime)}` : ""}
            </span>
          )}
          {open.length > 0 && (
            <span className={`mt-0.5 text-[14px] ${due?.tone === "danger" ? "text-danger" : due?.tone === "warn" ? "text-warn" : "text-body"}`}>
              {open.length} to book{open[0].details.bookBy ? `, next by ${shortDate(open[0].details.bookBy)}` : ""}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
