import { ArrowUp, ArrowUpLeft, Bookmark, Check, CircleAlert, LoaderCircle } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Canvas, Plan, TripDefaults } from "@/lib/ai/canvas";
import { ApiError, post, readNdjson } from "@/lib/client";
import { day, money } from "@/lib/format";
import type { Hack } from "@/lib/hacks";
import type { Itinerary } from "@/lib/types";
import type { VerifiedSeller } from "@/lib/verify";
import { AirportField } from "./airport-field";
import { PROVIDER_NAME, type Provider } from "./connect-ai";
import { ItineraryCard, type SellerCheck } from "./itinerary-card";
import type { Fare } from "./sellers-panel";
import { BearingProgress } from "./bearing";
import { useCascade } from "./motion";
import { Button, Chip, Pill, Segmented, Select } from "./ui";

type SearchState = { state: "waiting" | "running" | "done" | "error"; count?: number; cheapest?: number | null; error?: string };
export type Board = {
  prompt: string;
  status: string | null;
  plan: Plan | null;
  searches: SearchState[];
  canvas: Canvas | null;
  options: Record<string, { itinerary: Itinerary; search: number }>;
  hacks: (Hack & { search: string })[];
  error: string | null;
  running: boolean;
  /** Set once this shortlist is saved to Trips. */
  savedId?: string;
};

const EXAMPLES = [
  "Bay Area to New York for Thanksgiving week, back the Sunday after. Cheapest that isn't miserable.",
  "A long weekend in Mexico City from LA in early December, nonstop only.",
  "Business class Seattle to Tokyo in March for under $3,000 if possible.",
  "Chicago to London next spring, flexible by a few days, I'm bringing a checked bag.",
];

/** Earlier turns sent with each message, so a short reply has context. */
const MAX_HISTORY = 4;

const TAG_TONE = { best: "accent", cheapest: "neutral", fastest: "neutral", comfort: "neutral", hack: "neutral", alternative: "neutral" } as const;

export function AiCanvas({
  provider,
  models,
  connected,
  onConnect,
  context,
  checks,
  onCheck,
  trustedOnly,
  filters,
  defaults,
  onSaveHome,
  intro,
  signedIn,
  onSignIn,
  onOpenTrips,
}: {
  provider: Provider | null;
  models: { id: string; label: string }[];
  connected: Record<Provider, boolean>;
  onConnect: () => void;
  context: Record<string, unknown> | null;
  checks: Record<string, SellerCheck>;
  onCheck: (it: Itinerary) => void;
  trustedOnly: boolean;
  filters: Record<string, unknown>;
  defaults: TripDefaults;
  /** Saves home airports to the traveller's preferences. Resolves with an error message or null. */
  onSaveHome: (codes: string[]) => Promise<string | null>;
  /** Shown until the first message; the conversation replaces it. */
  intro: ReactNode;
  signedIn: boolean;
  onSignIn: () => void;
  /** Shows the saved trip in Trips. */
  onOpenTrips: (id: string) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<Board[]>([]);
  const [model, setModel] = useState<string>("");
  const [active, setActive] = useState<Provider | null>(provider);
  const abort = useRef<AbortController | null>(null);
  const use = active && connected[active] ? active : provider;
  const last = turns.at(-1) ?? null;
  const running = Boolean(last?.running);
  const started = turns.length > 0;

  // Stop generating on the traveller's subscription if this view goes away.
  useEffect(() => () => abort.current?.abort(), []);

  const run = async (text: string, history: Board[] = turns, tripDefaults: TripDefaults = defaults) => {
    if (!use || !text.trim() || running) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const index = history.length;
    const fresh: Board = { prompt: text, status: "Starting", plan: null, searches: [], canvas: null, options: {}, hacks: [], error: null, running: true };
    setTurns([...history, fresh]);
    setPrompt("");
    requestAnimationFrame(() => document.getElementById(`turn-${index}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    // Only the newest run may touch its turn; an aborted earlier run stays quiet.
    const update = (fn: (b: Board) => Board) => {
      if (abort.current === ctrl) setTurns((ts) => ts.map((b, i) => (i === index ? fn(b) : b)));
    };
    const earlier = history
      .filter((b) => b.canvas)
      .slice(-MAX_HISTORY)
      .map((b) => ({ prompt: b.prompt, reply: `${b.canvas!.headline} ${b.canvas!.summary}`.trim().slice(0, 600) }));
    try {
      const res = await fetch("/api/ai/canvas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: use, model: model || undefined, prompt: text, context, filters, defaults: tripDefaults, history: earlier }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        update((b) => ({ ...b, error: body?.error ?? `Request failed (HTTP ${res.status}).`, running: false }));
        return;
      }
      await readNdjson(res, (ev) => {
        switch (ev.type) {
          case "status":
            update((b) => ({ ...b, status: String(ev.text) }));
            break;
          case "plan": {
            const plan = ev.plan as Plan;
            update((b) => ({ ...b, plan, status: plan.searches.length ? `Running ${plan.searches.length} searches` : b.status, searches: plan.searches.map(() => ({ state: "waiting" })) }));
            break;
          }
          case "search":
            update((b) => ({ ...b, searches: b.searches.map((s, i) => (i === ev.index ? { state: ev.state as SearchState["state"], count: ev.count as number, cheapest: ev.cheapest as number, error: ev.error as string } : s)) }));
            break;
          case "canvas":
            update((b) => ({ ...b, canvas: ev.canvas as Canvas, options: ev.options as Board["options"], hacks: ev.hacks as Board["hacks"], status: null }));
            break;
          case "error":
            update((b) => ({ ...b, error: String(ev.error), status: null }));
            break;
          case "done":
            update((b) => ({ ...b, running: false, status: null }));
            break;
        }
      });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) update((b) => ({ ...b, error: "Lost the connection to the AI. Try again.", running: false }));
    } finally {
      update((b) => ({ ...b, running: false }));
    }
  };

  const newTrip = () => {
    abort.current?.abort();
    abort.current = null;
    setTurns([]);
    setPrompt("");
  };

  // Saving a home airport answers the planner's question, so ask the same thing again in place.
  const saveHome = async (codes: string[]): Promise<string | null> => {
    const problem = await onSaveHome(codes);
    if (!problem && last) run(last.prompt, turns.slice(0, -1), { ...defaults, homeAirports: codes });
    return problem;
  };

  // Saves a finished shortlist with its searches, so Trips can re-check the fare daily.
  const saveTrip = async (index: number): Promise<string | null> => {
    const b = turns[index];
    if (!b?.plan || !b.canvas) return "Nothing to save yet.";
    const fares = b.searches.map((s) => s.cheapest).filter((c): c is number => typeof c === "number" && c > 0);
    const price = fares.length ? Math.min(...fares) : Math.min(...Object.values(b.options).map((o) => o.itinerary.price));
    try {
      const { id } = await post<{ id: string }>("/api/trips", {
        snapshot: { prompt: b.prompt, plan: b.plan, canvas: b.canvas, options: b.options, hacks: b.hacks, searches: b.searches },
        searches: b.plan.searches,
        filters,
        price,
      });
      setTurns((ts) => ts.map((t, i) => (i === index ? { ...t, savedId: id } : t)));
      return null;
    } catch (err) {
      return err instanceof ApiError ? err.message : "Couldn't save the trip.";
    }
  };

  const connectedList = (Object.keys(connected) as Provider[]).filter((p) => connected[p]);

  return (
    <div className="space-y-8">
      {!started && intro}

      {turns.map((t, i) => {
        const latest = i === turns.length - 1;
        return (
          <div key={i} id={`turn-${i}`} className={`scroll-mt-24 ${i > 0 ? "pt-10" : ""}`}>
            <BoardView
              board={t}
              latest={latest}
              checks={checks}
              onCheck={onCheck}
              trustedOnly={trustedOnly}
              onFollowup={(f) => run(f)}
              save={!t.running && t.canvas && t.canvas.picks.length > 0 ? <SaveTrip savedId={t.savedId} signedIn={signedIn} onSignIn={onSignIn} onSave={() => saveTrip(i)} onOpen={onOpenTrips} /> : null}
            />
            {latest && t.plan?.needsOrigin && !t.running && !defaults.homeAirports.length && <OriginAsk onSave={saveHome} />}
          </div>
        );
      })}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(prompt);
        }}
        data-tour="plan-box"
        className={`rounded-2xl bg-card outline-2 -outline-offset-2 outline-transparent transition-[outline-color] duration-150 has-[textarea:focus]:outline-accent ${started ? "sticky bottom-4 z-20 shadow-float max-sm:bottom-20" : ""}`}
      >
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              run(prompt);
            }
          }}
          rows={started ? 2 : 3}
          maxLength={1200}
          placeholder={started ? "Reply, or change the trip." : "Describe the trip. Where, roughly when, and what matters to you."}
          className="block w-full resize-none bg-transparent px-5 pt-5 text-[17px] leading-relaxed text-ink outline-none placeholder:text-mute focus-visible:outline-none!"
          aria-label={started ? "Reply" : "Describe your trip"}
        />
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3 pt-1">
          {connectedList.length > 1 && (
            <Segmented label="AI account" value={use ?? connectedList[0]} onChange={setActive} options={connectedList.map((p) => [p, PROVIDER_NAME[p]])} />
          )}
          {use && models.length > 0 && (
            <Select look="pill" label="Model" value={model} onChange={setModel} options={[["", "Default model"], ...models.map((m): [string, string] => [m.id, m.label])]} />
          )}
          {context && !started && <span className="px-2 text-[13px] text-mute">Uses your search form as a starting point</span>}
          <div className="ml-auto flex items-center gap-2">
            {started && (
              <Button type="button" variant="ghost" onClick={newTrip}>
                New trip
              </Button>
            )}
            {use ? (
              <Button type="submit" variant="primary" disabled={!prompt.trim() || running}>
                {running ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUp size={15} />}
                {started ? "Send" : "Plan trip"}
              </Button>
            ) : (
              <Button type="button" variant="primary" onClick={onConnect}>
                Connect ChatGPT or Grok
              </Button>
            )}
          </div>
        </div>
      </form>

      {!started && (
        <div>
          <h2 className="mb-2 px-1 text-[14px] text-mute">Or start from one of these</h2>
          <ul className="-mx-3">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button type="button" onClick={() => (use ? run(ex, []) : setPrompt(ex))} className="group flex w-full cursor-pointer items-center gap-4 rounded-lg px-4 py-3 text-left text-[15px] leading-relaxed text-body hover:bg-card hover:text-ink">
                  <span className="min-w-0 flex-1">{ex}</span>
                  <ArrowUpLeft size={16} className="shrink-0 text-stone transition-[translate,color] duration-(--spring-ms) ease-spring group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function SaveTrip({ savedId, signedIn, onSignIn, onSave, onOpen }: { savedId?: string; signedIn: boolean; onSignIn: () => void; onSave: () => Promise<string | null>; onOpen: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (savedId)
    return (
      <p className="inline-flex items-center gap-2 text-[14px] text-body">
        <Check size={15} className="text-ok" /> Saved. We&apos;ll email you if the price drops.{" "}
        <button type="button" onClick={() => onOpen(savedId)} className="cursor-pointer text-accent hover:underline">
          Set alerts
        </button>
      </p>
    );
  if (!signedIn)
    return (
      <Button  onClick={onSignIn}>
        <Bookmark size={14} /> Sign in to save this trip
      </Button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(await onSave());
          setBusy(false);
        }}
      >
        <Bookmark size={14} /> {busy ? "Saving…" : "Save trip and get alerts"}
      </Button>
      {error && <span className="text-[13px] text-danger">{error}</span>}
    </span>
  );
}

function OriginAsk({ onSave }: { onSave: (codes: string[]) => Promise<string | null> }) {
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(await onSave(codes));
    setBusy(false);
  };
  return (
    <div className="rise mt-6 max-w-xl space-y-4 rounded-xl bg-card p-5">
      <AirportField bare label="Where you usually fly from. Saved to your preferences, so Plan won't ask again." value={codes} onChange={setCodes} placeholder="City or airport" />
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <Button variant="primary" size="sm" disabled={!codes.length || busy} onClick={save}>
        {busy ? "Saving…" : "Save and plan"}
      </Button>
    </div>
  );
}

export function BoardView({ board, latest, checks, onCheck, trustedOnly, onFollowup, save = null, onBook }: { board: Board; latest: boolean; save?: ReactNode; checks: Record<string, SellerCheck>; onCheck: (it: Itinerary) => void; trustedOnly: boolean; onFollowup: (f: string) => void; onBook?: (it: Itinerary, seller: VerifiedSeller, fare: Fare) => void }) {
  const { plan, canvas } = board;
  const picks = useCascade<HTMLDivElement>(Boolean(canvas));
  return (
    <div className="space-y-7">
      <p className="ml-auto w-fit max-w-[min(640px,85%)] rounded-2xl rounded-br-sm bg-elevated px-4 py-3 text-[15px] leading-relaxed text-ink">{board.prompt}</p>

      {plan && plan.searches.length > 0 && (
        <section aria-label="Searches" className="rise rounded-xl bg-card p-2">
          {plan.understanding && <p className="max-w-3xl px-3 pb-2 pt-3 text-[15px] leading-relaxed text-body">{plan.understanding}</p>}
          <ul>
            {plan.searches.map((s, i) => (
              <SearchRow key={i} search={s} state={board.searches[i]} />
            ))}
          </ul>
          {plan.assumptions.length > 0 && <p className="px-3 pb-3 pt-2 text-[13px] text-mute">Assumed: {plan.assumptions.join("; ")}</p>}
        </section>
      )}

      {board.status && <BearingProgress label={`${board.status}…`} />}
      {board.error && (
        <p role="alert" className="rise flex items-center gap-3 rounded-xl bg-card p-4 text-[14px] text-ink">
          <CircleAlert size={17} className="shrink-0 text-danger" aria-hidden /> {board.error}
        </p>
      )}

      {canvas && (
        <section aria-label="AI picks" className="space-y-8 pt-2">
          <div className="rise">
            <h2 className={canvas.picks.length ? "font-display text-[clamp(26px,3.2vw,34px)] text-ink" : "text-[20px] font-semibold leading-snug tracking-[-0.015em] text-ink"}>{canvas.headline}</h2>
            {canvas.summary && <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">{canvas.summary}</p>}
            {save && <div className="mt-5">{save}</div>}
          </div>
          <div ref={picks} className="space-y-8">
            {canvas.picks.map((p) => {
              const opt = board.options[p.ref];
              if (!opt) return null;
              return (
                <div key={p.ref}>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h3 className="text-[18px] font-semibold tracking-[-0.015em] text-ink">{p.title}</h3>
                    <Pill tone={TAG_TONE[p.tag]} className="capitalize">
                      {p.tag}
                    </Pill>
                  </div>
                  <p className="mb-3 mt-1.5 max-w-[72ch] text-[15px] leading-relaxed text-body">
                    {p.why}
                    {p.tradeoff && <span className="text-mute"> The tradeoff: {p.tradeoff}</span>}
                  </p>
                  <ItineraryCard it={opt.itinerary} badges={[]} check={checks[opt.itinerary.id]} onCheck={() => onCheck(opt.itinerary)} trustedOnly={trustedOnly} alt={new Set()} onBook={onBook && ((s, f) => onBook(opt.itinerary, s, f))} />
                </div>
              );
            })}
          </div>
          {board.hacks.length > 0 && (
            <div>
              <h3 className="text-[18px] font-semibold tracking-[-0.015em] text-ink">Ways to pay less</h3>
              <ul className="mt-2 divide-y divide-hairline">
                {board.hacks.map((h) => (
                  <li key={`${h.search}-${h.title}`} className="flex items-baseline justify-between gap-6 py-3">
                    <span className="min-w-0 text-[13px] leading-relaxed text-mute">
                      <span className="block text-[15px] font-medium text-ink">{h.title}</span>
                      {h.search}. {h.detail}
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold text-ink tnum">{money(h.saving)} less</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {canvas.tips.length > 0 && (
            <div>
              <h3 className="text-[18px] font-semibold tracking-[-0.015em] text-ink">Good to know</h3>
              <ul className="mt-2 max-w-[72ch] list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-body marker:text-stone">
                {canvas.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {latest && canvas.followups.length > 0 && !board.running && (
            <div className="flex flex-wrap gap-2">
              {canvas.followups.map((f) => (
                <Chip key={f} on={false} onClick={() => onFollowup(f)} className="max-w-full !whitespace-normal text-left">
                  {f}
                </Chip>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function SearchRow({ search: s, state: st }: { search: Plan["searches"][number]; state?: SearchState }) {
  const mark =
    st?.state === "done" ? <Check size={16} className="pop-chip text-ok" /> : st?.state === "error" ? <CircleAlert size={16} className="pop-chip text-danger" /> : st?.state === "running" ? <LoaderCircle size={16} className="animate-spin text-accent" /> : <span className="block size-2 rounded-full bg-stone" />;
  return (
    <li className="flex items-start gap-3 rounded-lg px-3 py-2.5 text-[14px]">
      <span className="flex h-5 w-4 shrink-0 items-center justify-center">{mark}</span>
      <span className="min-w-0 flex-1">
        <span className="font-medium text-ink">{s.label}</span>
        <span className="block text-[13px] leading-relaxed text-mute tnum">
          {s.from.join(", ")} to {s.to.join(", ")}, {day(s.depart)}
          {s.return ? ` – ${day(s.return)}` : ""}
          {s.why && `. ${s.why}`}
        </span>
      </span>
      <span className="shrink-0 text-[14px] text-ink tnum">{st?.state === "done" ? (st.cheapest ? `from ${money(st.cheapest)}` : "No flights") : st?.state === "error" ? "Failed" : ""}</span>
    </li>
  );
}
