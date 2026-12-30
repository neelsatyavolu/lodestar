import { useState, type ReactNode } from "react";
import type { Preferences } from "@/lib/preferences";
import { AirportField } from "./airport-field";
import { Dialog, Group } from "./dialog";
import { Mark } from "./mark";
import { Slide } from "./motion";
import { ADULT_OPTIONS, AllianceChips, BAG_OPTIONS, CABIN_OPTIONS, STOP_OPTIONS } from "./preferences-dialog";
import { DiningFields, DoingFields } from "./tastes";
import { Button, Select, Toggle } from "./ui";

// First run after sign-up: one or two questions per page, every page
// skippable, preferences saved before the last page, which offers to connect
// ChatGPT or Grok for Plan.

type Page = { title: string; hint: string; body: (p: Preferences, set: <K extends keyof Preferences>(k: K, v: Preferences[K]) => void) => ReactNode };

const PAGES: Page[] = [
  {
    title: "Where do you usually fly from?",
    hint: "Your home airports fill in new searches, and Plan uses them when you don't say where you're leaving from.",
    body: (p, set) => <AirportField bare label="Home airports" value={p.homeAirports} onChange={(v) => set("homeAirports", v)} placeholder="City or airport" />,
  },
  {
    title: "Do you stick to an alliance?",
    hint: "Handy if you collect miles or have status. Leave it blank to see every airline.",
    body: (p, set) => (
      <div className="space-y-5">
        <AllianceChips value={p.alliances} onChange={(v) => set("alliances", v)} />
        <AirportField bare kind="airline" max={10} label="Airlines to rank higher (optional)" value={p.preferredAirlines} onChange={(v) => set("preferredAirlines", v)} placeholder="Airline name or code" />
      </div>
    ),
  },
  {
    title: "Any airlines you'd rather skip?",
    hint: "They won't show up in search results or in Plan.",
    body: (p, set) => <AirportField bare kind="airline" max={20} label="Never show these airlines" value={p.avoidedAirlines} onChange={(v) => set("avoidedAirlines", v)} placeholder="Airline name or code" />,
  },
  {
    title: "How do you usually travel?",
    hint: "The defaults for new searches. You can change them on any search.",
    body: (p, set) => (
      <div className="grid gap-4 sm:grid-cols-2">
        <Group label="Cabin">
              <Select label="Cabin" value={p.cabin} onChange={(v) => set("cabin", v)} options={CABIN_OPTIONS} />
            </Group>
        <Group label="Travellers">
              <Select label="Travellers" value={p.adults} onChange={(v) => set("adults", v)} options={ADULT_OPTIONS} />
            </Group>
      </div>
    ),
  },
  {
    title: "Bags and stops?",
    hint: "Prices include checked bags when you add them, so the cheapest fare is the real cheapest.",
    body: (p, set) => (
      <div className="grid gap-4 sm:grid-cols-2">
        <Group label="Checked bags">
              <Select label="Checked bags" value={p.bags} onChange={(v) => set("bags", v)} options={BAG_OPTIONS} />
            </Group>
        <Group label="Stops">
              <Select label="Stops" value={p.stops} onChange={(v) => set("stops", v)} options={STOP_OPTIONS} />
            </Group>
      </div>
    ),
  },
  {
    title: "Anything you won't fly?",
    hint: "Turn these on to hide those flights everywhere.",
    body: (p, set) => (
      <div className="flex flex-col items-start gap-2">
        <Toggle checked={p.avoidRedEyes} onChange={(v) => set("avoidRedEyes", v)} label="Red-eyes" />
        <Toggle checked={p.noBasicEconomy} onChange={(v) => set("noBasicEconomy", v)} label="Basic economy" />
      </div>
    ),
  },
  {
    title: "How do you like to eat when you travel?",
    hint: "Trips uses this when you ask for a dining plan. Pick a few, or skip.",
    body: (p, set) => <DiningFields p={p} set={set} />,
  },
  {
    title: "And the rest of the day?",
    hint: "For activity ideas and hotel picks on your trips.",
    body: (p, set) => <DoingFields p={p} set={set} />,
  },
];

export function Onboarding({
  open,
  initial,
  aiConnected,
  onSave,
  onConnectAi,
  onDone,
}: {
  open: boolean;
  initial: Preferences;
  aiConnected: boolean;
  /** Saves the answers. Resolves with an error message or null. */
  onSave: (prefs: Preferences) => Promise<string | null>;
  onConnectAi: () => void;
  onDone: () => void;
}) {
  const [p, setP] = useState<Preferences>(initial);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => setP((cur) => ({ ...cur, [k]: v }));
  const total = PAGES.length + 1;
  const page = PAGES[step];
  const onAiPage = step === PAGES.length;

  const next = async () => {
    setError(null);
    if (step < PAGES.length - 1) return setStep(step + 1);
    // Leaving the last question: save, so closing on the AI page keeps the answers.
    setBusy(true);
    const problem = await onSave(p);
    setBusy(false);
    if (problem) return setError(problem);
    setStep(PAGES.length);
  };

  return (
    <Dialog
      open={open}
      onClose={onDone}
      title="Set up Lodestar"
      bare
      width={520}
      footer={
        <div className="space-y-2">
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="quiet" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            {onAiPage ? (
              <>
                <Button variant="quiet" className="ml-auto" onClick={onDone}>
                  {aiConnected ? "Continue" : "Maybe later"}
                </Button>
                {!aiConnected && (
                  <Button variant="primary" onClick={onConnectAi}>
                    Connect ChatGPT or Grok
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button variant="quiet" className="ml-auto" onClick={() => (step < PAGES.length - 1 ? setStep(step + 1) : next())}>
                  Skip
                </Button>
                <Button variant="primary" disabled={busy} onClick={next}>
                  {busy ? "Saving…" : "Next"}
                </Button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="px-6 pb-2 pt-6">
        <div className="flex items-center gap-4">
          <Mark size={30} />
          <div className="flex flex-1 gap-1" role="img" aria-label={`Step ${step + 1} of ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-elevated">
                <span className={`block size-full origin-left rounded-full bg-accent transition-[scale] duration-(--spring-ms) ease-spring ${i <= step ? "" : "[scale:0_1]"}`} />
              </span>
            ))}
          </div>
        </div>
        <Slide index={step} className="min-h-[260px] pt-7">
          {onAiPage ? (
            <>
              <h3 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink">{aiConnected ? "Plan is ready to go." : "Last step: connect your AI."}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-body">
                {aiConnected
                  ? "Your AI account is connected. Next, a quick look at how Plan works."
                  : "Plan turns a sentence like “Chennai over the holidays, nonstop if it's close” into several live searches and a shortlist. It runs on your own ChatGPT or Grok subscription, and the connection is saved to your account."}
              </p>
            </>
          ) : (
            <>
              <h3 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink">{page.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-body">{page.hint}</p>
              <div className="mt-7">{page.body(p, set)}</div>
            </>
          )}
        </Slide>
      </div>
    </Dialog>
  );
}
