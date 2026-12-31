"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { safeReturnPath } from "@/lib/account/return-path";
import { xanomErrorMessage } from "@/lib/xanom/messages";
import { ApiError, api, post } from "@/lib/client";
import { money } from "@/lib/format";
import { flexHack, type Hack } from "@/lib/hacks";
import { ALLIANCE_LABEL, DEFAULT_PREFERENCES, displayName, type Preferences } from "@/lib/preferences";
import type { SearchResult, Savings } from "@/lib/search";
import type { DayPrice, Itinerary } from "@/lib/types";
import type { Verified } from "@/lib/verify";
import { CircleAlert, X } from "lucide-react";
import { AccountDialog, type Account } from "./account-dialog";
import { AgentAccess } from "./agent-access";
import { AiCanvas } from "./ai-canvas";
import { ConfirmHost } from "./confirm";
import { ConnectAI, PROVIDER_NAME, type Provider } from "./connect-ai";
import { Bearing, BearingProgress } from "./bearing";
import { PreferencesDialog } from "./preferences-dialog";
import { MODES, TopBar, type Mode } from "./top-bar";
import { scrollBehavior, Slide } from "./motion";
import { Hero } from "./hero";
import { Onboarding } from "./onboarding";
import { Tour, type TourStep } from "./tour";
import { Stays } from "./stays";
import { Trips } from "./trips";
import { Journeys } from "./journeys/journeys";
import { DateStrip, HackCards, type SavingsCheck } from "./hacks";
import { ItineraryCard, allAirlines, type SellerCheck } from "./itinerary-card";
import { Results } from "./results";
import { SearchForm, defaultForm, toQuery, type FormState } from "./search-form";
import { Button, IconButton, Pill, Spinner } from "./ui";


function tourSteps(showPlan: () => void): TourStep[] {
  return [
    { target: '[data-tour="ai"]', title: "Plan", body: "Start here. Plan finds flights from a plain sentence instead of a form.", before: showPlan },
    { target: '[data-tour="plan-box"]', title: "Say the trip", body: "Type where and roughly when, like “Chennai Dec 7 to 20, nonstop if it's close”. Plan runs several live searches with your preferences and shortlists the best options. Reply to change anything." },
    { target: '[data-tour="search"]', title: "Flights", body: "Prefer a form? This one shows live fares and also tries nearby airports, a few days either side, and two one-way tickets." },
    { target: '[data-tour="trips"]', title: "Trips", body: "All your trips, day by day. Forward a confirmation or connect Flint and it files itself. Saved Plan shortlists are watched here too, with an email when the fare drops." },
    { target: '[data-tour="prefs"]', title: "Your preferences", body: "Everything you just set lives here. Change it any time." },
    { target: '[data-tour="account"]', title: "Your account", body: "Preferences, agents, the theme and signing out are all in here." },
  ];
}
type AiStatus = { connected: Record<Provider, boolean>; models: Record<Provider, { id: string; label: string }[]> };

const CHECK_CONCURRENCY = 2;

/** Runs at most `limit` jobs at once, in the order they were queued. */
function createQueue<T>(limit: number, worker: (item: T) => Promise<void>) {
  let running = 0;
  let pending: T[] = [];
  const drain = () => {
    while (running < limit && pending.length) {
      const item = pending[0];
      pending = pending.slice(1);
      running += 1;
      worker(item).finally(() => {
        running -= 1;
        drain();
      });
    }
  };
  return {
    push(item: T, same: (a: T) => boolean) {
      pending = [...pending.filter((p) => !same(p)), item];
      drain();
    },
    /** Drop everything not yet started and return it. */
    clear(): T[] {
      const dropped = pending;
      pending = [];
      return dropped;
    },
  };
}

function formFromUrl(): FormState | null {
  const p = new URLSearchParams(window.location.search);
  const from = p.get("from")?.split(",").filter(Boolean);
  const to = p.get("to")?.split(",").filter(Boolean);
  const depart = p.get("depart");
  if (!from?.length || !to?.length || !depart) return null;
  const ret = p.get("return");
  return { ...defaultForm(), from, to, depart, return: ret, roundTrip: Boolean(ret), cabin: (p.get("cabin") as FormState["cabin"]) ?? "ECONOMY", adults: Number(p.get("adults") ?? 1) || 1 };
}

/** Saved preferences as form defaults. Airports already typed (or from a shared link) are kept. */
function applyPreferences(f: FormState, p: Preferences): FormState {
  return { ...f, from: f.from.length ? f.from : p.homeAirports, cabin: p.cabin, stops: p.stops, adults: p.adults, bags: p.bags, nearby: p.nearby, flexible: p.flexible, split: p.split };
}

/** The search request: the form plus the traveller's filters. */
function queryFor(f: FormState, p: Preferences) {
  return {
    ...toQuery(f),
    alliances: p.alliances,
    avoidAirlines: p.avoidedAirlines,
    preferAirlines: p.preferredAirlines,
    noBasicEconomy: p.noBasicEconomy,
    avoidRedEyes: p.avoidRedEyes,
    avoidSelfTransfer: p.avoidSelfTransfer,
  };
}

/** Short labels for the filters in effect, shown under the search form. */
function preferenceChips(p: Preferences): string[] {
  return [
    ...p.alliances.map((a) => `${ALLIANCE_LABEL[a]} only`),
    p.preferredAirlines.length ? `Prefer ${p.preferredAirlines.join(", ")}` : "",
    p.avoidedAirlines.length ? `Never ${p.avoidedAirlines.join(", ")}` : "",
    p.avoidRedEyes ? "No red-eyes" : "",
    p.noBasicEconomy ? "No basic economy" : "",
    p.avoidSelfTransfer ? "No self-transfers" : "",
  ].filter(Boolean);
}

function formToUrl(f: FormState): string {
  const p = new URLSearchParams({ from: f.from.join(","), to: f.to.join(","), depart: f.depart });
  if (f.roundTrip && f.return) p.set("return", f.return);
  if (f.cabin !== "ECONOMY") p.set("cabin", f.cabin);
  if (f.adults !== 1) p.set("adults", String(f.adults));
  return `?${p}`;
}

export function App() {
  const [mode, setMode] = useState<Mode>("search");
  const [accountChecked, setAccountChecked] = useState(false);
  // The saved trip to show in Trips, from an alert email's link or a fresh save.
  const [focusTrip, setFocusTrip] = useState<string | null>(null);
  // Set by Flint's pairing page link (/?connect=flint): opens Trips with the Connect Flint steps.
  const [pairFlint, setPairFlint] = useState(false);
  const pairAfterSignIn = useRef(false);
  // An invite link (/?invite=…) opened signed out: joined right after signing in.
  const inviteAfterSignIn = useRef<string | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [searched, setSearched] = useState<FormState | null>(null);
  const [calendar, setCalendar] = useState<{ key: string; days: DayPrice[] | null; loading: boolean }>({ key: "", days: null, loading: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, SellerCheck>>({});
  const [trustedOnly, setTrustedOnly] = useState(true);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [savings, setSavings] = useState<SavingsCheck>({ state: "idle" });
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [accountDialog, setAccountDialog] = useState<{ open: boolean; mode: "signin" | "register"; key: number }>({ open: false, mode: "signin", key: 0 });
  const [prefsDialog, setPrefsDialog] = useState({ open: false, key: 0 });
  const [agentsOpen, setAgentsOpen] = useState(false);
  // Where to go after signing in, when a page on this site (like an agent's consent screen) sent the traveller here.
  const afterSignIn = useRef<string | null>(null);
  // Why a Xanom sign-in that came back failed, shown in the sign-in dialog.
  const [xanomError, setXanomError] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState({ open: false, key: 0 });
  const [touring, setTouring] = useState(false);
  // Set when onboarding hands off to the AI sign-in, so the tour starts once that closes.
  const tourAfterConnect = useRef(false);
  const prefsRef = useRef<Preferences>(DEFAULT_PREFERENCES);
  const searchCtrl = useRef<AbortController | null>(null);
  // The search behind the results on screen, so "Look for more savings" asks about the same trip.
  const answered = useRef<{ query: ReturnType<typeof queryFor>; signal: AbortSignal } | null>(null);
  const queue = useRef<ReturnType<typeof createQueue<Itinerary>> | null>(null);

  const refreshAi = useCallback(() => {
    api<AiStatus>("/api/ai/status").then(setAi).catch(() => setAi({ connected: { codex: false, grok: false }, models: { codex: [], grok: [] } }));
  }, []);

  const sellerQueue = useCallback(() => {
    queue.current ??= createQueue<Itinerary>(CHECK_CONCURRENCY, (it) =>
      post<Verified>("/api/sellers", { tfs: it.tfs, airlines: allAirlines(it), price: it.price })
        .then((data) => setChecks((c) => ({ ...c, [it.id]: { state: "done", data } })))
        .catch((err) => setChecks((c) => ({ ...c, [it.id]: { state: "error", error: err instanceof Error ? err.message : "Seller check failed." } }))),
    );
    return queue.current;
  }, []);

  const check = useCallback(
    (it: Itinerary) => {
      if (!it.tfs) return;
      setChecks((c) => ({ ...c, [it.id]: { state: "loading" } }));
      sellerQueue().push(it, (q) => q.id === it.id);
    },
    [sellerQueue],
  );

  const search = useCallback(
    async (f: FormState) => {
      searchCtrl.current?.abort();
      const ctrl = new AbortController();
      searchCtrl.current = ctrl;
      setBusy(true);
      setError(null);
      setSplitOpen(false);
      setHighlight(null);
      window.history.replaceState(null, "", formToUrl(f));
      try {
        const query = queryFor(f, prefsRef.current);
        const data = await post<SearchResult>("/api/search", query, ctrl.signal);
        answered.current = { query, signal: ctrl.signal };
        setSavings({ state: "idle" });
        setResult(data);
        setSearched(f);
        // Checks queued for the old results never ran: reset them so they can be retried.
        const dropped = sellerQueue().clear();
        if (dropped.length) {
          setChecks((c) => Object.fromEntries(Object.entries(c).filter(([id]) => !dropped.some((it) => it.id === id))));
        }
        if (f.flexible) {
          // The calendar is slow on Google's side; show results first and add it when it lands.
          const key = formToUrl(f);
          setCalendar({ key, days: null, loading: true });
          post<DayPrice[]>("/api/calendar", queryFor(f, prefsRef.current), ctrl.signal)
            .then((days) => setCalendar((c) => (c.key === key ? { key, days, loading: false } : c)))
            .catch(() => setCalendar((c) => (c.key === key ? { key, days: [], loading: false } : c)));
        } else setCalendar({ key: "", days: null, loading: false });
      } catch (err) {
        if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setError(err instanceof ApiError ? err.message : "Search failed. Try again.");
        setResult(null);
      } finally {
        if (searchCtrl.current === ctrl) setBusy(false);
      }
    },
    [sellerQueue],
  );

  /** The deeper look for savings. A new search cancels it, like everything else about the old results. */
  const findSavings = useCallback(async (shown: SearchResult) => {
    if (!answered.current) return;
    const { query, signal } = answered.current;
    setSavings({ state: "loading" });
    const cheapest = shown.itineraries.length ? Math.min(...shown.itineraries.map((it) => it.price)) : null;
    try {
      const data = await post<Savings>("/api/savings", { ...query, known: { cheapest, baseline: shown.baseline } }, signal);
      if (!signal.aborted) setSavings({ state: "done", data });
    } catch (err) {
      // Back to the button: if the new search fails too, these results are gone anyway.
      setSavings(signal.aborted ? { state: "idle" } : { state: "error", error: err instanceof ApiError ? err.message : "The extra searches failed. Try again." });
    }
  }, []);

  const adoptPreferences = useCallback((p: Preferences, fillForm: boolean) => {
    prefsRef.current = p;
    setPrefs(p);
    setTrustedOnly(p.trustedOnly);
    if (fillForm) setForm((f) => applyPreferences(f, p));
  }, []);

  /** Joins the trip an invite link is for and opens it. */
  const joinInvite = useCallback(async (token: string) => {
    try {
      const { journeyId } = await post<{ journeyId: string }>("/api/invites/accept", { token });
      window.history.replaceState(null, "", `/?trip=${journeyId}`);
      setMode("trips");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open that invite.");
    }
  }, []);

  useEffect(() => {
    refreshAi();
    const fromUrl = formFromUrl();
    // Saved preferences first (they filter the search), then a shared link's search if there is one.
    api<{ user: Account | null; preferences: Preferences | null }>("/api/account")
      .then((res) => {
        setAccount(res.user);
        // Back from accounts.xanom.co: ?xanom=welcome|linked, or ?xanom_error=<code>.
        const back = new URL(window.location.href);
        const xanomDone = back.searchParams.get("xanom");
        const xanomFailed = xanomErrorMessage(back.searchParams.get("xanom_error"));
        if (xanomDone || xanomFailed) {
          back.searchParams.delete("xanom");
          back.searchParams.delete("xanom_error");
          window.history.replaceState(null, "", `${back.pathname}${back.search}${back.hash}`);
        }
        if (xanomFailed && res.user) setError(xanomFailed);
        else if (xanomFailed) {
          setXanomError(xanomFailed);
          setAccountDialog((d) => ({ open: true, mode: "signin", key: d.key + 1 }));
        }
        if (xanomDone === "welcome" && res.user) setOnboarding((o) => ({ open: true, key: o.key + 1 }));
        if (xanomDone === "linked" && res.user) setPrefsDialog((d) => ({ open: true, key: d.key + 1 }));
        const trip = new URLSearchParams(window.location.search).get("trip");
        if (res.user && trip) {
          setFocusTrip(trip);
          setMode("trips");
        } else if (trip) {
          // A trip link opened signed out: sign in, then come back to it.
          afterSignIn.current = safeReturnPath(`${window.location.pathname}${window.location.search}`, window.location.origin);
          setAccountDialog((d) => ({ open: true, mode: "signin", key: d.key + 1 }));
        }
        if (new URLSearchParams(window.location.search).get("connect") === "flint") {
          window.history.replaceState(null, "", window.location.pathname);
          if (res.user) {
            setMode("trips");
            setPairFlint(true);
          } else {
            pairAfterSignIn.current = true;
            setAccountDialog((d) => ({ open: true, mode: "signin", key: d.key + 1 }));
          }
        }
        const query = new URLSearchParams(window.location.search);
        const invite = query.get("invite");
        if (invite) {
          // Out of the address bar first: the token works once and shouldn't sit in history.
          window.history.replaceState(null, "", window.location.pathname);
          if (res.user) joinInvite(invite);
          else {
            inviteAfterSignIn.current = invite;
            setAccountDialog((d) => ({ open: true, mode: "register", key: d.key + 1 }));
          }
        }
        if (query.has("agents") && res.user) setAgentsOpen(true);
        if (query.has("signin") && !res.user) {
          const next = query.get("next");
          afterSignIn.current = safeReturnPath(next, window.location.origin);
          setAccountDialog((d) => ({ open: true, mode: "signin", key: d.key + 1 }));
        }
        if (res.preferences) adoptPreferences(res.preferences, !fromUrl);
      })
      .catch(() => {})
      .finally(() => {
        setAccountChecked(true);
        // Development only: /?welcome replays the sign-up onboarding and tour.
        if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("welcome")) {
          setOnboarding((o) => ({ open: true, key: o.key + 1 }));
        }
        if (fromUrl) {
          setForm(fromUrl);
          search(fromUrl);
        }
      });
  }, [refreshAi, search, adoptPreferences, joinInvite]);

  const savePreferences = async (p: Preferences): Promise<string | null> => {
    if (account) {
      try {
        await api("/api/preferences", { method: "PUT", body: JSON.stringify(p) });
      } catch (err) {
        return err instanceof Error ? err.message : "Couldn't save your preferences.";
      }
    }
    adoptPreferences(p, true);
    if (result && searched) search(applyPreferences(searched, p));
    return null;
  };

  const signedIn = (a: Account, p: Preferences, created: boolean) => {
    setAccount(a);
    adoptPreferences(p, true);
    refreshAi();
    if (afterSignIn.current) {
      window.location.assign(afterSignIn.current);
      return;
    }
    if (inviteAfterSignIn.current) {
      const token = inviteAfterSignIn.current;
      inviteAfterSignIn.current = null;
      joinInvite(token);
      return;
    }
    if (pairAfterSignIn.current) {
      pairAfterSignIn.current = false;
      setMode("trips");
      setPairFlint(true);
      return;
    }
    // A new account answers a few questions, connects its AI, then gets a short tour.
    if (created) setOnboarding((o) => ({ open: true, key: o.key + 1 }));
  };

  const signOut = async () => {
    await post("/api/account/logout", {}).catch(() => {});
    setAccount(null);
    setMode((m) => (m === "trips" ? "search" : m));
    adoptPreferences(DEFAULT_PREFERENCES, false);
    refreshAi();
  };

  const focus = (id: string) => {
    setHighlight(id);
    requestAnimationFrame(() => document.getElementById(`it-${id}`)?.scrollIntoView({ behavior: scrollBehavior(), block: "center" }));
  };

  const onHack = (h: Hack) => {
    if (h.apply) {
      // The hack names the search changes that reproduce it; run that search.
      const base = searched ?? form;
      const a = h.apply;
      const next: FormState = {
        ...base,
        from: a.from ?? base.from,
        depart: a.depart ?? base.depart,
        cabin: a.cabin ?? base.cabin,
        adults: a.adults ?? base.adults,
        ...(a.return !== undefined ? { return: a.return, roundTrip: a.return !== null ? true : base.roundTrip } : {}),
      };
      setForm(next);
      search(next);
    } else if (h.kind === "split") {
      setSplitOpen(true);
      requestAnimationFrame(() => document.getElementById("split")?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }));
    } else if (h.itineraryIds[0]) focus(h.itineraryIds[0]);
  };

  const connected = ai?.connected ?? { codex: false, grok: false };
  const provider: Provider | null = connected.codex ? "codex" : connected.grok ? "grok" : null;
  const alt = new Set([...(result?.airports.nearbyFrom ?? []), ...(result?.airports.nearbyTo ?? [])]);
  const dateHack = result && searched && calendar.days ? flexHack(calendar.days, searched.depart, searched.roundTrip ? searched.return : null, searched.bags ? null : result.baseline) : null;
  const hacks = result ? [...result.hacks, ...(dateHack ? [dateHack] : []), ...(savings.state === "done" ? savings.data.hacks : [])].sort((a, b) => b.saving - a.saving) : [];
  const split = result?.hacks.find((h) => h.kind === "split");
  const splitPair = split && result?.oneWays ? [result.oneWays.out.find((i) => i.id === split.itineraryIds[0]), result.oneWays.back.find((i) => i.id === split.itineraryIds[1])].filter((i): i is Itinerary => Boolean(i)) : [];

  const onPairShown = useCallback(() => setPairFlint(false), []);

  const openPrefs = () => setPrefsDialog((d) => ({ open: true, key: d.key + 1 }));
  const openAccount = (m: "signin" | "register") => setAccountDialog((d) => ({ open: true, mode: m, key: d.key + 1 }));
  /** Each place starts at its top; the page doesn't keep the last one's scroll. */
  const goTo = (m: Mode) => {
    if (m !== mode) window.scrollTo({ top: 0 });
    setMode(m);
  };

  const disconnect = async (p: Provider) => {
    await post(`/api/ai/${p}/logout`, {}).catch(() => {});
    refreshAi();
  };

  return (
    <>
      <TopBar
        mode={mode}
        onMode={goTo}
        user={account ? { name: displayName(prefs.displayName, account.email), email: account.email } : null}
        onConnectAi={!provider && ai ? () => setConnectOpen(true) : null}
        onPreferences={openPrefs}
        onAgents={() => setAgentsOpen(true)}
        onSignIn={() => openAccount("signin")}
        onSignOut={signOut}
      />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 pb-24 sm:px-6 sm:has-[[data-hero]]:flex sm:has-[[data-hero]]:flex-col sm:has-[[data-hero]]:justify-center">
        <Slide index={MODES.indexOf(mode)}>
        {/* These stay mounted so switching keeps the search and a running AI canvas. */}
        <div hidden={mode !== "search"}>
          <section className={result ? "pb-8 pt-4" : "pb-10 pt-6 sm:pt-12"}>
            {!result && (
              <Hero title="Lower fares." second="Less searching." art={<Bearing from={form.from[0] ?? ""} to={form.to[0] ?? ""} busy={busy} />}>
                Live prices from Google Flights. Every search also tries nearby airports, nearby dates and two one-way tickets.
              </Hero>
            )}
            <SearchForm form={form} onChange={setForm} onSubmit={() => search(form)} busy={busy} filters={{ alliances: prefs.alliances, avoidAirlines: prefs.avoidedAirlines }} />
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
              {preferenceChips(prefs).map((c) => (
                <Pill key={c}>{c}</Pill>
              ))}
              <button type="button" onClick={openPrefs} className="cursor-pointer px-1 text-mute hover:text-ink pointer-coarse:min-h-11">
                {account ? "Edit preferences" : "Set alliances and preferences"}
              </button>
              {!account && (
                <button type="button" onClick={() => openAccount("register")} className="cursor-pointer px-1 text-mute hover:text-ink pointer-coarse:min-h-11">
                  Create an account to keep them
                </button>
              )}
            </div>
          </section>

          {error && <ErrorNote text={error} onClose={() => setError(null)} />}
          {busy && !result && (
            <div className="space-y-3">
              <BearingProgress label="Asking airlines and agencies, and trying nearby airports and dates" />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[104px] rounded-xl" />
              ))}
            </div>
          )}

            {result && (
              <div className="space-y-8" aria-busy={busy}>
                {busy && <BearingProgress label="Looking for fresh prices" />}
                {result.warnings.length > 0 && <p className="text-xs text-mute">Some extra checks didn&apos;t finish: {result.warnings.join("; ")}</p>}
                {result.itineraries.length > 0 && <HackCards hacks={hacks} onAction={onHack} check={savings} busy={busy} onCheck={() => findSavings(result)} />}
                <DateStrip
                  loading={calendar.loading}
                  days={calendar.days ?? []}
                  selected={searched?.depart ?? form.depart}
                  onPick={(d) => {
                    const next = { ...form, depart: d.depart, return: form.roundTrip ? (d.return ?? form.return) : form.return };
                    setForm(next);
                    search(next);
                  }}
                />
                {splitOpen && splitPair.length === 2 && (
                  <section id="split" className="rise scroll-mt-20 space-y-3 rounded-2xl bg-elevated p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2 pl-1">
                      <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink tnum">Two one-way tickets · {money(splitPair[0].price + splitPair[1].price)} total</h3>
                      <IconButton label="Close" onClick={() => setSplitOpen(false)}>
                        <X size={16} />
                      </IconButton>
                    </div>
                    <p className="max-w-2xl pl-1 text-[13px] text-mute">{split?.caution}</p>
                    {splitPair.map((it) => (
                      <ItineraryCard key={it.id} it={it} badges={[]} check={checks[it.id]} onCheck={() => check(it)} trustedOnly={trustedOnly} alt={alt} />
                    ))}
                  </section>
                )}
                {result.itineraries.length ? (
                  <Results itineraries={result.itineraries} labels={result.labels} checks={checks} onCheck={check} alt={alt} highlight={highlight} trustedOnly={trustedOnly} />
                ) : (
                  <p className="rounded-xl bg-card p-6 text-[14px] text-mute">No flights found for these dates. Try nearby dates or other airports.</p>
                )}
              </div>
            )}
        </div>
        <div hidden={mode !== "stays"}>
          <Stays trustedOnly={trustedOnly} />
        </div>
        <div hidden={mode !== "ai"}>
          <section className="pt-6 sm:pt-12">
            <AiCanvas
              intro={
                <Hero title="Say the trip." second="Get the shortlist." art={<Bearing fan from="" to="" hints={["", ""]} busy={false} />}>
                  Your ChatGPT or Grok account plans several live searches at once, then lays out the best options with the reasons and the catches.
                </Hero>
              }
              defaults={{ homeAirports: prefs.homeAirports, cabin: prefs.cabin, stops: prefs.stops, adults: prefs.adults, bags: prefs.bags }}
              onSaveHome={(codes) => savePreferences({ ...prefs, homeAirports: codes })}
              provider={provider}
              models={provider ? (ai?.models[provider] ?? []) : []}
              connected={connected}
              onConnect={() => setConnectOpen(true)}
              context={form.from.length && form.to.length ? toQuery(form) : null}
              filters={{
                alliances: prefs.alliances,
                avoidAirlines: prefs.avoidedAirlines,
                preferAirlines: prefs.preferredAirlines,
                noBasicEconomy: prefs.noBasicEconomy,
                avoidRedEyes: prefs.avoidRedEyes,
                avoidSelfTransfer: prefs.avoidSelfTransfer,
              }}
              checks={checks}
              onCheck={check}
              trustedOnly={trustedOnly}
              signedIn={Boolean(account)}
              onSignIn={() => openAccount("signin")}
              onOpenTrips={(id) => {
                setFocusTrip(id);
                setMode("trips");
              }}
            />
          </section>
        </div>
        {mode === "trips" && !account && (
          <section className="pt-6 sm:pt-12">
            {accountChecked ? (
              <Hero
                title="Your trips,"
                second="day by day."
                art={<Bearing from="" to="" hints={["", ""]} busy={false} />}
                actions={
                  <>
                    <Button size="lg" variant="primary" onClick={() => openAccount("signin")}>
                      Sign in
                    </Button>
                    <Button size="lg" onClick={() => openAccount("register")}>
                      Create account
                    </Button>
                  </>
                }
              >
                Sign in to see your trips, bookings, packing list and fare watches.
              </Hero>
            ) : (
              <Spinner />
            )}
          </section>
        )}
        {account && mode === "trips" && (
          <Journeys
            account={account.email}
            provider={provider}
            onConnectAi={() => setConnectOpen(true)}
            pairFlint={pairFlint}
            onPairShown={onPairShown}
            watching={<Trips embedded focus={focusTrip} onPlan={() => setMode("ai")} checks={checks} onCheck={check} trustedOnly={trustedOnly} />}
          />
        )}
        </Slide>
      </main>

      {/* A trip fills the window beside its map; the note belongs under the searches. */}
      {mode !== "trips" && (
        <footer className="mx-auto w-full max-w-[1160px] px-4 pb-10 text-[13px] leading-relaxed text-mute max-sm:pb-28 sm:px-6">
          <p className="max-w-2xl">Prices are in US dollars with taxes, as each seller showed them when you searched. Skywake doesn&apos;t sell tickets or rooms: you book with the airline, hotel or agency.</p>
        </footer>
      )}

      <AgentAccess open={agentsOpen} onClose={() => setAgentsOpen(false)} />
      <ConfirmHost />
      <AccountDialog
        key={`account-${accountDialog.key}`}
        open={accountDialog.open}
        initialMode={accountDialog.mode}
        onClose={() => {
          // Closed without signing in: a later sign-up shouldn't jump to the link that asked.
          afterSignIn.current = null;
          setXanomError(null);
          setAccountDialog((d) => ({ ...d, open: false }));
        }}
        onSignedIn={signedIn}
        pendingPreferences={prefs}
        initialError={xanomError}
        xanomReturn={() =>
          afterSignIn.current ??
          (inviteAfterSignIn.current ? `/?invite=${encodeURIComponent(inviteAfterSignIn.current)}` : pairAfterSignIn.current ? "/?connect=flint" : null)
        }
      />
      <PreferencesDialog
        key={`prefs-${prefsDialog.key}`}
        open={prefsDialog.open}
        onClose={() => setPrefsDialog((d) => ({ ...d, open: false }))}
        value={prefs}
        signedIn={Boolean(account)}
        email={account?.email ?? null}
        xanomEmail={account?.xanomEmail ?? null}
        onSave={savePreferences}
        onSignOut={signOut}
        aiName={provider ? PROVIDER_NAME[provider] : null}
        onDisconnectAi={() => provider && disconnect(provider)}
        onCreateAccount={(p) => {
          adoptPreferences(p, true);
          setAccountDialog((d) => ({ open: true, mode: "register", key: d.key + 1 }));
        }}
      />
      <Onboarding
        key={`onboarding-${onboarding.key}`}
        open={onboarding.open}
        initial={prefs}
        aiConnected={Boolean(provider)}
        onSave={savePreferences}
        onConnectAi={() => {
          tourAfterConnect.current = true;
          setOnboarding((o) => ({ ...o, open: false }));
          setConnectOpen(true);
        }}
        onDone={() => {
          setOnboarding((o) => ({ ...o, open: false }));
          setTouring(true);
        }}
      />
      {touring && <Tour steps={tourSteps(() => setMode("ai"))} onDone={() => setTouring(false)} />}
      <ConnectAI
        open={connectOpen}
        onClose={() => {
          setConnectOpen(false);
          if (tourAfterConnect.current) {
            tourAfterConnect.current = false;
            setTouring(true);
          }
        }} onConnected={() => refreshAi()} signedIn={Boolean(account)} />
    </>
  );
}

function ErrorNote({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div role="alert" className="rise mb-6 flex items-center gap-3 rounded-xl bg-card py-3 pl-4 pr-2 text-[14px] text-ink">
      <CircleAlert size={17} className="shrink-0 text-danger" aria-hidden />
      <p className="min-w-0 flex-1">{text}</p>
      <IconButton label="Dismiss" onClick={onClose}>
        <X size={16} />
      </IconButton>
    </div>
  );
}
